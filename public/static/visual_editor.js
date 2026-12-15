/**
 * SellerHub Sovereign Visual On-Screen Editor & Annotator Engine
 * Allows point-and-click on-screen editing, styling, custom Supabase storage asset uploads,
 * component addition, deletion, category/product management, map placement, and real-time silent sync.
 */

(function () {
  'use strict';

  // Global Editor State
  window.isVisualEditorActive = false;

  // Ultra High-Contrast Toast Notification Utility (Guaranteed Top Z-Index & Legibility)
  window.sellerShowToast = function(msg, icon = 'check_circle') {
    let t = document.getElementById('seller-live-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'seller-live-toast';
      document.body.appendChild(t);
    }
    const iconName = typeof icon === 'string' ? icon : (icon ? 'check_circle' : 'info');
    t.className = 'fixed bottom-6 right-6 z-[2000000] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl transition-all duration-300 transform translate-y-0 opacity-100 pointer-events-auto notranslate';
    t.style.cssText = 'position: fixed !important; bottom: 24px !important; right: 24px !important; z-index: 2000000 !important; background-color: #0f172a !important; color: #ffffff !important; border: 2px solid #10b981 !important; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.6), 0 0 20px rgba(16, 185, 129, 0.4) !important;';
    t.innerHTML = '<span class="material-symbols-outlined text-emerald-400 text-xl font-bold notranslate shrink-0" style="color: #34d399 !important;" translate="no">' + iconName + '</span> <span class="text-white font-bold text-sm tracking-wide" style="color: #ffffff !important; font-weight: 700 !important;">' + msg + '</span>';
    clearTimeout(window.__sellerToastTimer);
    window.__sellerToastTimer = setTimeout(() => {
      t.style.transform = 'translateY(16px)';
      t.style.opacity = '0';
      t.style.pointerEvents = 'none';
    }, 3500);
  };

  window.activeInspectedElement = null;
  window.inspectedComponentData = {};
  window.currentStoreId = window.currentStoreId || 'store_artisan_01';

  window.getActiveStoreId = function () {
    if (window.CURRENT_STORE_ID && typeof window.CURRENT_STORE_ID === 'string' && window.CURRENT_STORE_ID.trim()) {
      return window.CURRENT_STORE_ID.trim();
    }
    if (window.currentStoreId && typeof window.currentStoreId === 'string' && window.currentStoreId.trim()) {
      return window.currentStoreId.trim();
    }
    const urlParams = new URLSearchParams(window.location.search);
    const paramStore = urlParams.get('storeId') || urlParams.get('store_id') || urlParams.get('sellerId');
    if (paramStore) return paramStore;
    const pathParts = window.location.pathname.split('/');
    const storeIdx = pathParts.indexOf('store');
    if (storeIdx !== -1 && pathParts[storeIdx + 1]) {
      const slug = pathParts[storeIdx + 1];
      const slugMap = { 'artisancrafts': 'store_artisan_01', 'delhi6': 'store_delhi6' };
      if (slugMap[slug]) return slugMap[slug];
      return 'store_' + slug.replace(/[^a-zA-Z0-9_-]/g, '_');
    }
    const localStore = localStorage.getItem('sellerhub_active_store_id') || localStorage.getItem('seller_store_id') || localStorage.getItem('activeStoreId');
    if (localStore) return localStore;
    return 'store_artisan_01';
  };

  window.currentStoreSlug = window.currentStoreSlug || 'artisancrafts';

  window.customizerBaseSettings = window.customizerBaseSettings || {
    logo: { logo_url: '', desktop_logo_width: 140, mobile_logo_width: 100, favicon_url: '' },
    colors: {
      scheme1_bg: '#ffffff', scheme1_text: '#0f172a', scheme1_primary: '#059669', scheme1_button_label: '#ffffff', scheme1_secondary_outline: '#059669', scheme1_border: '#e2e8f0', scheme1_shadow: 'rgba(0,0,0,0.08)',
      scheme2_bg: '#f8fafc', scheme2_text: '#334155', scheme2_border: '#cbd5e1',
      scheme3_bg: '#fef3c7', scheme3_text: '#78350f', scheme3_accent: '#d97706',
      scheme4_bg: '#090d16', scheme4_text: '#f8fafc', scheme4_border: 'rgba(255,255,255,0.1)',
      scheme5_bg: '#ffffff', scheme5_text: '#0f172a', scheme5_border: '#e2e8f0'
    },
    typography: { headings_font: 'Cinzel', headings_scale: 100, headings_letter_spacing: 0, headings_uppercase: false, body_font: 'Inter', body_scale: 100, body_weight: '400' },
    layout: { page_width: '1440px', section_spacing: '48px', grid_gap: '16px' },
    animations: { reveal_on_scroll: 'fade-up', hover_zoom: 'zoom-in', smooth_transitions: true },
    badges: { corner_position: 'top-left', shape: 'rounded-full', sale_badge_color: '#ef4444', sold_out_badge_style: 'solid_gray' },
    buttons: { primary_radius: 12, primary_border_width: 0, primary_shadow: 'subtle', primary_text_transform: 'none', secondary_style: 'outline', secondary_radius: 12, signin_button_style: 'pill_capsule' },
    cart: { cart_type: 'drawer', enable_cart_notes: true, free_shipping_progress: true, free_shipping_threshold: 499 },
    drawers: { drawer_bg_blur: true, drawer_corner_radius: 16, backdrop_opacity: 50 },
    icons: { stroke_width: 'normal', icon_style: 'outline' },
    inputs: { bg_style: 'solid', border_radius: 10, border_width: 1, focus_ring_color: '#059669' },
    popovers: { corner_radius: 16, elevation_shadow: 'medium', close_btn_style: 'top_right_circle' },
    prices: { currency_format: 'INR ₹', trailing_zeros: 'hide', show_sale_price_first: true, savings_badge_display: 'both' },
    product_cards: { card_frame_style: 'bordered', quick_add_button: 'hover_only', mobile_quick_add: 'compact_pill', corner_radius: 16, inner_padding: 12, show_vendor: true, show_rating: true, image_aspect_ratio: 'square' },
    search: { predictive_search: true, search_modal_type: 'drawer', corner_radius: 12, placeholder_text: 'Search 18 SKUs...' },
    swatches: { swatch_type: 'variant_images', swatch_size: '34px', swatch_shape: 'circle' },
    variant_pickers: { selector_style: 'pill_buttons', low_stock_threshold: 5 },
    custom_css: { css: '' }
  };


  const STOCK_PRESETS = [
    { name: 'Royal Brass Peacock Diya', url: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=800&q=80', tag: '35% OFF', category: 'Brassware' },
    { name: 'Kashi Pure Katan Gold Zari Saree', url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80', tag: 'SILKMARK', category: 'Varanasi Silk' },
    { name: 'Chola Terracotta Cookware Pot', url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80', tag: 'NATURAL CLAY', category: 'Terracotta' },
    { name: 'Himalayan Raw Forest Honey (500g)', url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80', tag: '100% PURE', category: 'Organic Harvest' },
    { name: 'Estate Reserve Arabica Coffee Beans', url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80', tag: 'SINGLE ORIGIN', category: 'Estate Brews' },
    { name: '24k Saffron Kumkumadi Facial Elixir', url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80', tag: 'AYURVEDA', category: 'Wellness' }
  ];

  // =========================================================================
  // 1. INITIALIZATION & FLOATING TOOLBAR
  // =========================================================================

  function isVisualEditorAllowedOnCurrentPage() {
    // If inside an iframe (like Live Storefront Sandbox Preview modal), NEVER show editor toolbar or inspector chrome!
    if (window.self !== window.top) {
      return false;
    }

    // On customer-facing storefront pages (/store/:slug or /), ONLY allow editor chrome if explicitly requested with query flag
    const isStorefront = window.location.pathname.startsWith('/store') || window.location.pathname === '/';
    if (isStorefront) {
      const params = new URLSearchParams(window.location.search);
      const isExplicitEditor = params.get('edit') === '1' || 
                               params.get('customizer') === '1' ||
                               params.has('theme_editor');
      return isExplicitEditor;
    }

    return true;
  }

  window.initVisualEditor = function (options = {}) {
    if (options.storeId) window.currentStoreId = options.storeId;
    if (options.storeSlug) window.currentStoreSlug = options.storeSlug;

    if (!isVisualEditorAllowedOnCurrentPage()) {
      const existingToolbar = document.getElementById('visual-editor-floating-toolbar');
      if (existingToolbar) existingToolbar.remove();
      return;
    }

    mountEditorToolbar();
    mountInspectorModal();
    mountAssetsLibraryModal();
    mountVisualCustomizerSidebar();
    annotatePageComponents();
    setupUniversalElementTargeting();
    if (typeof window.enableCanvasHoverInspection === 'function') {
      window.enableCanvasHoverInspection();
    }

    console.log('[VisualEditor] Initialized with Universal Component Inspection & Hybrid Storage for store:', window.currentStoreId);
  };

  function mountEditorToolbar() {
    if (!document.body || document.getElementById('visual-editor-floating-toolbar')) return;

    if (!isVisualEditorAllowedOnCurrentPage()) {
      return;
    }

    const isSellerPortal = window.location.pathname.startsWith('/seller') || document.body.classList.contains('seller-dashboard-body');

    const toolbar = document.createElement('div');
    toolbar.id = 'visual-editor-floating-toolbar';
    toolbar.className = `fixed bottom-5 left-1/2 -translate-x-1/2 z-[100000] flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-white/95 dark:bg-slate-950/90 backdrop-blur-2xl border-2 border-emerald-500/50 shadow-2xl shadow-emerald-500/20 text-slate-900 dark:text-white transition-all duration-300 flex-wrap sm:flex-nowrap justify-center ${isSellerPortal && !window.isVisualEditorActive ? 'hidden' : ''}`;
    toolbar.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="w-3 h-3 rounded-full ${window.isVisualEditorActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400 dark:bg-slate-500'}"></span>
        <span class="text-xs font-mono font-black tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
          <span class="material-symbols-outlined text-sm">edit_note</span>
          <span class="hidden sm:inline">UNIVERSAL VISUAL INSPECTOR</span>
        </span>
      </div>

      <div class="h-4 w-px bg-slate-200 dark:bg-white/20 hidden sm:block"></div>

      <!-- Toggle Mode -->
      <button id="btn-toggle-visual-editor" onclick="window.toggleVisualEditorMode()" class="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${window.isVisualEditorActive ? 'bg-emerald-500 text-slate-950 shadow-md' : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10'}">
        <span class="material-symbols-outlined text-sm">${window.isVisualEditorActive ? 'visibility' : 'draw'}</span>
        <span>${window.isVisualEditorActive ? 'Inspector Active (ON)' : 'Enable Inspector'}</span>
      </button>

      <!-- Side Customizer Drawer Trigger -->
      <button id="btn-open-customizer-sidebar" onclick="window.openVisualCustomizerSidebar()" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-emerald-500/20">
        <span class="material-symbols-outlined text-sm">tune</span>
        <span>Side Customizer</span>
      </button>

      <!-- Store Assets Library Modal Trigger -->
      <button onclick="window.openStoreAssetsLibraryModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-indigo-500/20">
        <span class="material-symbols-outlined text-sm">photo_library</span>
        <span>Assets Library</span>
      </button>

      <!-- Quick Upload Image (Supabase) -->
      <button onclick="window.openQuickAssetUploadModal('images')" title="Upload image to Supabase cloud storage" class="hidden md:flex px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer items-center gap-1 border border-slate-300 dark:border-white/10">
        <span class="material-symbols-outlined text-sm text-emerald-500">image</span>
        <span>+ Image</span>
      </button>

      <!-- Quick Upload Video (Local Seller Folder) -->
      <button onclick="window.openQuickAssetUploadModal('videos')" title="Upload video to seller local directory uploads/<storeId>/videos/ (0% cloud bandwidth cost)" class="hidden md:flex px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-all cursor-pointer items-center gap-1 border border-slate-300 dark:border-white/10">
        <span class="material-symbols-outlined text-sm text-amber-500">movie</span>
        <span>+ Video (Local)</span>
      </button>

      <div class="hidden lg:flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 pl-1">
        <span>Click any component to tweak</span>
      </div>

      <!-- Collapse & Close Window Actions -->
      <div class="flex items-center gap-1 border-l border-slate-200 dark:border-white/20 pl-2">
        <button type="button" id="btn-collapse-floating-toolbar" onclick="window.collapseEditorToolbar()" title="Collapse Toolbar" class="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs cursor-pointer transition-colors">
          <span class="material-symbols-outlined text-sm">remove</span>
        </button>
        <button type="button" id="btn-close-floating-toolbar" onclick="window.closeEditorToolbar()" title="Close Toolbar" class="w-6 h-6 rounded-lg bg-slate-100 hover:bg-rose-500/20 text-slate-600 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:text-slate-300 flex items-center justify-center text-xs cursor-pointer transition-colors">
          <span class="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
    `;

    document.body.appendChild(toolbar);
  }

  window.collapseEditorToolbar = function () {
    const toolbar = document.getElementById('visual-editor-floating-toolbar');
    if (toolbar) toolbar.classList.add('hidden');
    let pill = document.getElementById('visual-editor-minimized-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'visual-editor-minimized-pill';
      pill.className = 'fixed bottom-4 right-4 z-[100000] px-3.5 py-2 rounded-full bg-slate-900/95 text-emerald-400 border border-emerald-500/40 shadow-2xl text-xs font-bold font-mono flex items-center gap-2 cursor-pointer hover:bg-slate-800 transition-all select-none';
      pill.innerHTML = `
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 ${window.isVisualEditorActive ? 'animate-pulse' : ''}"></span>
        <span>👑 Inspector ▾</span>
      `;
      pill.onclick = () => window.expandEditorToolbar();
      document.body.appendChild(pill);
    }
    pill.classList.remove('hidden');
    window.isToolbarCollapsed = true;
  };

  window.expandEditorToolbar = function () {
    const pill = document.getElementById('visual-editor-minimized-pill');
    if (pill) pill.classList.add('hidden');
    const toolbar = document.getElementById('visual-editor-floating-toolbar');
    if (toolbar) {
      toolbar.classList.remove('hidden');
      toolbar.style.display = '';
    }
    window.isToolbarCollapsed = false;
    window.isToolbarClosedByUser = false;
  };

  window.disableVisualEditorMode = function () {
    window.isVisualEditorActive = false;
    window.isToolbarClosedByUser = true;
    const toolbar = document.getElementById('visual-editor-floating-toolbar');
    if (toolbar) {
      toolbar.classList.add('hidden');
      toolbar.style.display = 'none';
    }
    const pill = document.getElementById('visual-editor-minimized-pill');
    if (pill) {
      pill.classList.add('hidden');
      pill.style.display = 'none';
    }
    if (typeof window.closeComponentInspectorSidebar === 'function') {
      window.closeComponentInspectorSidebar();
    }
    if (typeof window.closeVisualCustomizerSidebar === 'function') {
      window.closeVisualCustomizerSidebar();
    }
    if (_currentUniversalHoverEl) {
      _currentUniversalHoverEl.style.outline = '';
      _currentUniversalHoverEl.style.outlineOffset = '';
      _currentUniversalHoverEl.style.boxShadow = '';
      _currentUniversalHoverEl = null;
    }
    hideHoverBadge();
    try {
      localStorage.setItem('sellerhub_visual_editor_enabled', 'false');
    } catch (e) {}
    if (window.sellerShowToast) {
      window.sellerShowToast('Visual Inspector Mode Disabled. Reactivate anytime from the Theme Studio.', 'visibility_off');
    }
  };

  window.closeEditorToolbar = function () {
    window.disableVisualEditorMode();
  };

  window.toggleVisualEditorMode = function (forceState) {
    window.isVisualEditorActive = typeof forceState === 'boolean' ? forceState : !window.isVisualEditorActive;

    const toolbar = document.getElementById('visual-editor-floating-toolbar');
    const toolbarBtn = document.getElementById('btn-toggle-visual-editor');
    const pulseDot = document.querySelector('#visual-editor-floating-toolbar .rounded-full');
    const canvasBtn = document.getElementById('btn-canvas-click-to-edit');
    const bannerBtn = document.getElementById('btn-toggle-visual-editor-theme');

    if (!window.isVisualEditorActive) {
      // Cleanly remove outlines & hover badges
      if (_currentUniversalHoverEl) {
        _currentUniversalHoverEl.style.outline = '';
        _currentUniversalHoverEl.style.outlineOffset = '';
        _currentUniversalHoverEl.style.boxShadow = '';
        _currentUniversalHoverEl = null;
      }
      hideHoverBadge();
    }

    if (pulseDot) {
      pulseDot.className = window.isVisualEditorActive ? 'w-3 h-3 rounded-full bg-emerald-500 animate-pulse' : 'w-3 h-3 rounded-full bg-slate-400 dark:bg-slate-500';
    }

    if (toolbar && !window.isToolbarClosedByUser && !window.isToolbarCollapsed) {
      toolbar.classList.remove('hidden');
      toolbar.style.display = '';
    }

    if (toolbarBtn) {
      toolbarBtn.className = `px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${window.isVisualEditorActive ? 'bg-emerald-500 text-slate-950 shadow-md' : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10'}`;
      toolbarBtn.innerHTML = `
        <span class="material-symbols-outlined text-sm">${window.isVisualEditorActive ? 'visibility' : 'draw'}</span>
        <span>${window.isVisualEditorActive ? 'Inspector Active (ON)' : 'Enable Inspector'}</span>
      `;
    }

    if (canvasBtn) {
      if (window.isVisualEditorActive) {
        canvasBtn.className = 'px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold shadow-md shadow-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer ring-2 ring-emerald-400';
        canvasBtn.innerHTML = `
          <span class="material-symbols-outlined text-sm">edit_note</span>
          <span>Click-to-Edit Mode (ACTIVE)</span>
        `;
      } else {
        canvasBtn.className = 'px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-xs font-bold border border-emerald-500/30 dark:border-emerald-500/40 transition-all flex items-center gap-1 cursor-pointer';
        canvasBtn.innerHTML = `
          <span class="material-symbols-outlined text-xs">edit_note</span>
          <span>Click-to-Edit Mode</span>
        `;
      }
    }

    if (bannerBtn) {
      if (window.isVisualEditorActive) {
        bannerBtn.className = 'px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30 transition-all cursor-pointer flex items-center gap-1.5 ring-2 ring-emerald-400';
        bannerBtn.innerHTML = `
          <span class="material-symbols-outlined text-sm">visibility</span>
          <span>Visual Inspector (ON)</span>
        `;
      } else {
        bannerBtn.className = 'px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5';
        bannerBtn.innerHTML = `
          <span class="material-symbols-outlined text-sm">edit_note</span>
          <span>On-Screen Visual Inspector</span>
        `;
      }
    }

    if (pulseDot) {
      pulseDot.className = `w-3 h-3 rounded-full ${window.isVisualEditorActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400 dark:bg-slate-500'}`;
    }

    // Toggle outline visual styles on annotated elements
    const elements = document.querySelectorAll('[data-editable="true"]');
    elements.forEach(el => {
      if (window.isVisualEditorActive) {
        el.classList.add('cursor-pointer');
        el.setAttribute('title', `Click to edit: ${el.getAttribute('data-component-name') || 'Component'}`);
      } else {
        el.classList.remove('cursor-pointer');
        el.removeAttribute('title');
      }
    });

    if (window.sellerShowToast) {
      window.sellerShowToast(
        window.isVisualEditorActive
          ? '🎯 Visual Inspector ON: Click any section or element to edit!'
          : '👁️ Inspector mode disabled.',
        window.isVisualEditorActive ? 'draw' : 'visibility_off'
      );
    }
  };

  // =========================================================================
  // 2. PAGE COMPONENT ANNOTATION & HOVER BADGE
  // =========================================================================

  function annotatePageComponents() {
    if (!isVisualEditorAllowedOnCurrentPage()) {
      return;
    }

    const componentSpecs = [
      { id: 'preview-section-sec_announcement', type: 'announcement', name: 'Announcement Bar', icon: 'campaign' },
      { id: 'announcement-text', type: 'announcement', name: 'Announcement Text', icon: 'campaign' },
      { id: 'store-brand-name', type: 'header_brand', name: 'Store Brand Title', icon: 'store' },
      { id: 'store-brand-tagline', type: 'header_tagline', name: 'Store Brand Tagline', icon: 'verified' },
      { id: 'preview-section-sec_header', type: 'header', name: 'Header & Navigation', icon: 'menu' },
      { id: 'preview-hero-badge', type: 'hero_badge', name: 'Hero Exclusive Tag', icon: 'verified' },
      { id: 'preview-hero-title', type: 'hero_title', name: 'Hero Headline', icon: 'title' },
      { id: 'hero-headline', type: 'hero_title', name: 'Hero Headline', icon: 'title' },
      { id: 'preview-hero-desc', type: 'hero_desc', name: 'Hero Subheadline', icon: 'notes' },
      { id: 'hero-subheadline', type: 'hero_desc', name: 'Hero Subheadline', icon: 'notes' },
      { id: 'preview-hero-cta1', type: 'hero_cta', name: 'Primary CTA Button', icon: 'smart_button' },
      { id: 'preview-hero-cta2', type: 'hero_cta', name: 'Secondary CTA Button', icon: 'bolt' },
      { id: 'preview-hero-img', type: 'hero_img', name: 'Hero Banner Image', icon: 'image' },
      { id: 'hero-image', type: 'hero_img', name: 'Hero Banner Image', icon: 'image' },
      { id: 'preview-section-sec_hero', type: 'hero_slider', name: 'Hero Banner Container', icon: 'view_carousel' },
      { id: 'preview-section-sec_categories', type: 'categories', name: 'Product Category Strip', icon: 'category' },
      { id: 'preview-section-sec_showcase', type: 'product_showcase', name: 'Product Showcase Grid', icon: 'hotel_class' },
      { id: 'preview-section-sec_offer', type: 'offer_banner', name: 'Promotional Offer Tag', icon: 'local_offer' },
      { id: 'preview-section-sec_map_contact', type: 'map_contact', name: 'Store Map & Contact Placement', icon: 'location_on' },
      // Footer & Independent Footer Components
      { id: 'preview-section-sec_footer', type: 'footer', name: 'Modern Luxury Footer', icon: 'call_to_action' },
      { id: 'preview-footer-brand-title', type: 'footer_brand', name: 'Footer Brand Title', icon: 'business' },
      { id: 'preview-footer-brand-story', type: 'footer_story', name: 'Footer Brand Story & Mission', icon: 'history_edu' },
      { id: 'preview-footer-gstin', type: 'footer_gstin', name: 'Footer GSTIN & Compliance Badge', icon: 'shield' },
      { id: 'preview-footer-links-col1', type: 'footer_links', name: 'Footer Fulfillment Links', icon: 'link' },
      { id: 'preview-footer-links-col2', type: 'footer_links', name: 'Footer Artisan Guild Links', icon: 'link' },
      { id: 'preview-footer-trust-badges', type: 'footer_badges', name: 'Footer Payment & Trust Badges', icon: 'verified_user' },
      { id: 'preview-footer-contact-info', type: 'footer_contact', name: 'Footer Customer Care & Contact', icon: 'call' },
      { id: 'preview-footer-copyright', type: 'footer_copyright', name: 'Footer Statutory Copyright', icon: 'copyright' }
    ];

    componentSpecs.forEach(spec => {
      const el = document.getElementById(spec.id);
      if (el) {
        el.setAttribute('data-editable', 'true');
        el.setAttribute('data-component-type', spec.type);
        el.setAttribute('data-component-name', spec.name);
        el.setAttribute('data-component-icon', spec.icon);

        // Hover effect listener
        el.addEventListener('mouseenter', handleComponentHoverEnter);
        el.addEventListener('mouseleave', handleComponentHoverLeave);
        el.addEventListener('click', handleComponentClick);
      }
    });

    // Also annotate individual product cards in showcase
    const showcaseGrid = document.querySelector('#preview-section-sec_showcase .grid');
    if (showcaseGrid) {
      Array.from(showcaseGrid.children).forEach((card, idx) => {
        card.setAttribute('data-editable', 'true');
        card.setAttribute('data-component-type', 'product_card');
        card.setAttribute('data-component-name', `Product Card #${idx + 1}`);
        card.setAttribute('data-component-icon', 'shopping_bag');
        card.setAttribute('data-product-index', idx);
        card.addEventListener('mouseenter', handleComponentHoverEnter);
        card.addEventListener('mouseleave', handleComponentHoverLeave);
        card.addEventListener('click', handleComponentClick);
      });
    }

    // Also annotate individual category pills
    const categoriesGrid = document.querySelector('#preview-section-sec_categories .grid');
    if (categoriesGrid) {
      Array.from(categoriesGrid.children).forEach((pill, idx) => {
        pill.setAttribute('data-editable', 'true');
        pill.setAttribute('data-component-type', 'category_pill');
        pill.setAttribute('data-component-name', `Category Pill #${idx + 1}`);
        pill.setAttribute('data-component-icon', 'label');
        pill.setAttribute('data-category-index', idx);
        pill.addEventListener('mouseenter', handleComponentHoverEnter);
        pill.addEventListener('mouseleave', handleComponentHoverLeave);
        pill.addEventListener('click', handleComponentClick);
      });
    }

    // Auto-annotate any remaining sections, headers, footers, buttons, and images ONLY within an actual storefront container
    let storefrontContainer = document.getElementById('theme-storefront-preview-canvas');
    if (!storefrontContainer && (window.location.pathname.startsWith('/store') || document.getElementById('storefront-seller-preview-bar'))) {
      storefrontContainer = document.getElementById('store-catalog-view') || document.querySelector('main');
    }
    if (!storefrontContainer) {
      // In seller dashboard workspace: do NOT annotate dashboard cards/tables
      return;
    }

    storefrontContainer.querySelectorAll('header, footer, section, article, h1, h2, h3, h4, p, img, button, a.btn, a.rounded').forEach(el => {
      if (!el.hasAttribute('data-editable') && !isExcludedFromInspector(el)) {
        el.setAttribute('data-editable', 'true');
        const meta = getElementFriendlyMeta(el);
        el.setAttribute('data-component-name', meta.name);
        el.setAttribute('data-component-type', meta.type);
        el.setAttribute('data-component-icon', meta.icon);
      }
    });
  }

  function isSellerDashboardElement(target) {
    if (!target || !(target instanceof HTMLElement)) return false;
    // Check for seller cockpit / dashboard wrappers
    if (target.closest('#seller-parent-sidebar, aside, .master-header-capsule, header.cockpit-header, #seller-notifications-popover, #store-config-modal, #seasonal-alert-modal, #festival-alert-modal, #region-modal, #lang-modal, #merchant-profile-modal, #seller-settings-drawer-nav, #theme-cards-list, .studio-theme-card, #theme-editor-main-split, #view-desktop, #view-tablet, #view-mobile, #btn-reload-preview, .theme-filter-pill')) {
      return true;
    }
    // If on a seller portal route (/seller...) and NOT inside the preview canvas:
    const isSellerPortal = window.location.pathname.startsWith('/seller') || document.body.classList.contains('seller-dashboard-body');
    if (isSellerPortal && !target.closest('#theme-storefront-preview-canvas, [id^="preview-section-"]')) {
      return true;
    }
    return false;
  }

  function isExcludedFromInspector(target) {
    if (!target || !(target instanceof HTMLElement)) return true;
    if (target.id === 'visual-customizer-backdrop') return true;

    // NEVER inspect seller dashboard controls, navigation, cards, tables, or buttons!
    if (isSellerDashboardElement(target)) {
      return true;
    }

    // Never inspect customizer modals or floating tools
    if (target.closest('#visual-editor-floating-toolbar, #visual-inspector-modal, #store-assets-library-modal, #theme-code-editor-modal, #theme-visual-customizer-sidebar, #theme-component-inspector-sidebar, #theme-add-section-modal, #theme-add-page-modal, #visual-editor-hover-badge, #seller-toast-container, script, style, link, meta, head')) {
      return true;
    }

    // Allow inspection if target is inside an explicit storefront preview canvas or live storefront
    if (target.closest('#theme-storefront-preview-canvas, [id^="preview-section-"], [data-editable="true"], [data-section-id], [data-component-name]')) {
      return false;
    }

    if (window.location.pathname.startsWith('/store') || document.getElementById('storefront-seller-preview-bar')) {
      return false;
    }

    return true;
  }

  function getElementFriendlyMeta(el) {
    if (!el || !(el instanceof HTMLElement)) return { name: 'Component', icon: 'tune', type: 'block' };
    if (el.getAttribute('data-component-name')) {
      return {
        name: el.getAttribute('data-component-name'),
        icon: el.getAttribute('data-component-icon') || 'tune',
        type: el.getAttribute('data-component-type') || 'block'
      };
    }
    const tag = el.tagName.toLowerCase();
    const id = el.id || '';
    const cls = el.className || '';

    if (tag === 'header' || id.includes('header')) return { name: 'Store Header & Navigation', icon: 'menu', type: 'header' };
    if (tag === 'footer' || id.includes('footer')) return { name: 'Store Footer', icon: 'call_to_action', type: 'footer' };
    if (tag === 'h1' || cls.includes('hero-title')) return { name: 'Main Headline (H1)', icon: 'title', type: 'hero_title' };
    if (tag === 'h2') return { name: 'Section Heading (H2)', icon: 'format_size', type: 'heading' };
    if (tag === 'h3' || tag === 'h4') return { name: 'Subheading (' + tag.toUpperCase() + ')', icon: 'text_fields', type: 'subheading' };
    if (tag === 'button') return { name: 'Action Button', icon: 'smart_button', type: 'button' };
    if (tag === 'a') return { name: 'Navigation / Anchor Link', icon: 'link', type: 'link' };
    if (tag === 'img') return { name: 'Image Media (' + (el.alt || 'Asset') + ')', icon: 'image', type: 'image' };
    if (tag === 'video') return { name: 'Video Player Asset', icon: 'movie', type: 'video' };
    if (tag === 'p') return { name: 'Text Paragraph', icon: 'notes', type: 'paragraph' };
    if (tag === 'span' && (cls.includes('badge') || cls.includes('rounded'))) return { name: 'Badge Tag', icon: 'verified', type: 'badge' };
    if (tag === 'nav') return { name: 'Navigation Menu Bar', icon: 'menu_open', type: 'nav' };
    if (cls.includes('card') || cls.includes('bento')) return { name: 'Component Card Container', icon: 'dashboard', type: 'card' };
    return { name: `<${tag}> Component`, icon: 'view_quilt', type: 'generic' };
  }

  let _currentUniversalHoverEl = null;
  function setupUniversalElementTargeting() {
    if (!isVisualEditorAllowedOnCurrentPage()) return;
    // Intercept clicks on screen when editor mode is active or when clicking canvas elements directly
    document.addEventListener('click', function (e) {
      const target = e.target;

      // 1. Direct Click on Canvas inside Theme Setting or Storefront Preview
      const canvasEl = target.closest('#theme-storefront-preview-canvas, [id^="preview-section-"]');
      if (canvasEl) {
        // If clicking functional buttons inside canvas like Hide Announcement (✕) or slide arrows, allow normal execution
        if (target.closest('button[onclick*="toggleSectionVisibility"], button[onclick*="changeHeroSlide"], button[onclick*="togglePreviewWishlist"], button[onclick*="togglePreviewCartDrawer"]')) {
          return;
        }

        // CRITICAL FIX: If visual editor mode is disabled, NEVER force toggle mode on! Allow normal interaction!
        if (!window.isVisualEditorActive) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();

        window.handleCanvasElementClick(target);
        return;
      }

      // 2. If user is clicking normal dashboard navigation, cards, buttons, let it execute normally!
      if (isSellerDashboardElement(target)) {
        // If the customizer sidebar is open and user clicks blurred dashboard backdrop, close customizer
        if (window.isVisualEditorActive && target.closest('#seller-parent-sidebar, aside, #seller-header-capsule')) {
          window.closeVisualCustomizerSidebar();
        }
        return; // Allow normal click!
      }

      if (isExcludedFromInspector(target)) return;

      // 3. Point-and-click component inspection ONLY activates when visual editor is explicitly active!
      if (!window.isVisualEditorActive) return;

      e.preventDefault();
      e.stopPropagation();

      window.handleCanvasElementClick(target);
    }, true);

    // Universal Hover Highlight on any component ONLY when editor mode is explicitly active
    document.addEventListener('mouseover', function (e) {
      const target = e.target;
      if (!window.isVisualEditorActive) return; // Never show hover highlights when disabled!
      if (isSellerDashboardElement(target) || isExcludedFromInspector(target)) return;

      if (_currentUniversalHoverEl && _currentUniversalHoverEl !== target) {
        _currentUniversalHoverEl.style.outline = '';
        _currentUniversalHoverEl.style.outlineOffset = '';
        _currentUniversalHoverEl.style.boxShadow = '';
      }

      _currentUniversalHoverEl = target;
      target.style.outline = '2px dashed #10b981';
      target.style.outlineOffset = '2px';
      target.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.35)';

      showHoverBadge(target);
    }, true);

    document.addEventListener('mouseout', function (e) {
      const target = e.target;
      if (_currentUniversalHoverEl === target) {
        target.style.outline = '';
        target.style.outlineOffset = '';
        target.style.boxShadow = '';
        _currentUniversalHoverEl = null;
        hideHoverBadge();
      }
    }, true);
  }

  function handleComponentHoverEnter(e) {
    if (!window.isVisualEditorActive) return;
    const el = e.currentTarget;

    el.style.outline = '2px dashed #10b981';
    el.style.outlineOffset = '2px';
    el.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.35)';

    // Show floating pill tag
    showHoverBadge(el);
  }

  function handleComponentHoverLeave(e) {
    const el = e.currentTarget;
    el.style.outline = '';
    el.style.outlineOffset = '';
    el.style.boxShadow = '';

    hideHoverBadge();
  }

  let hoverBadgeEl = null;
  function showHoverBadge(targetEl) {
    if (!hoverBadgeEl) {
      hoverBadgeEl = document.createElement('div');
      hoverBadgeEl.id = 'visual-editor-hover-badge';
      hoverBadgeEl.className = 'fixed z-[105000] pointer-events-none px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-mono font-bold text-[10px] shadow-lg flex items-center gap-1.5 transition-all';
      document.body.appendChild(hoverBadgeEl);
    }

    const rect = targetEl.getBoundingClientRect();
    const meta = getElementFriendlyMeta(targetEl);
    const name = meta.name;
    const icon = meta.icon;

    hoverBadgeEl.innerHTML = `<span class="material-symbols-outlined text-xs">${icon}</span><span>${name}</span><span class="opacity-75">✎ Click to Edit</span>`;
    hoverBadgeEl.style.top = `${Math.max(10, rect.top - 28)}px`;
    hoverBadgeEl.style.left = `${Math.max(10, rect.left)}px`;
    hoverBadgeEl.classList.remove('hidden');
  }

  function hideHoverBadge() {
    if (hoverBadgeEl) hoverBadgeEl.classList.add('hidden');
  }

  window.handleCanvasElementClick = function (target) {
    if (!target) return;

    // 1. Maintain crystal-clear canvas visibility (no blur)
    const parentSidebar = document.getElementById('seller-parent-sidebar') || document.querySelector('aside');
    if (parentSidebar) {
      parentSidebar.style.filter = '';
      parentSidebar.style.opacity = '';
    }

    // 2. Identify Section & Subcomponent
    let targetSectionId = 'header';
    let subcomponent = null;

    if (target.closest('#preview-section-sec_header, #store-brand-title, #store-brand-logo, .preview-header-logo, [data-component-type="header"], [data-component-type="logo"]')) {
      targetSectionId = 'header';
      if (target.closest('#store-brand-logo, .preview-header-logo, [data-component-type="logo"], img')) {
        subcomponent = 'logo';
      } else if (target.closest('nav, [data-component-type="menu"], nav a')) {
        subcomponent = 'menu';
      }
    } else if (target.closest('#preview-section-sec_announcement, #announcement-text, #announcement-tag, [data-component-type="announcement"]')) {
      targetSectionId = 'announcement-bar';
    } else if (target.closest('#preview-section-sec_hero, #preview-hero-title, #preview-hero-desc, #preview-hero-img, #preview-hero-cta1, #preview-hero-cta2, [data-component-type="hero_slider"], [data-component-type="hero"]')) {
      targetSectionId = 'slideshow';
      if (target.closest('#preview-hero-img, img')) subcomponent = 'slide_image';
      else if (target.closest('#preview-hero-cta1, #preview-hero-cta2, button, a')) subcomponent = 'slide_button';
      else subcomponent = 'slide_text';
    } else if (target.closest('#preview-section-sec_categories, [data-component-type="categories"]')) {
      targetSectionId = 'collection-list';
    } else if (target.closest('#preview-section-sec_showcase, [data-component-type="product_showcase"]')) {
      targetSectionId = 'featured-collection';
    } else if (target.closest('#preview-section-sec_offer, [data-component-type="offer_banner"]')) {
      targetSectionId = 'marquee';
    } else if (target.closest('#preview-section-sec_map_contact, [data-component-type="map_contact"], form')) {
      targetSectionId = 'contact-form';
    } else if (target.closest('#preview-section-sec_footer, [data-component-type="footer"]')) {
      targetSectionId = 'footer';
      if (target.closest('.footer-social-link, .social-insta, .social-fb, .social-yt, .social-x, .social-wa, [data-component-type="social"], span')) {
        subcomponent = 'social';
      }
    } else {
      const container = target.closest('[id^="preview-section-"], [id^="section-"], [data-section-id]');
      if (container) {
        targetSectionId = (container.getAttribute('data-section-id') || container.id).replace(/^preview-section-/, '').replace(/^section-/, '');
      } else {
        targetSectionId = target.getAttribute('data-component-type') || 'generic';
      }
    }

    // 3. Open Customizer Side Menu Bar and Overlapping Component Inspector
    window.openVisualCustomizerSidebar(targetSectionId);
    window.openComponentInspectorSidebar(targetSectionId, target, subcomponent);
  };

  function handleComponentClick(e) {
    if (!window.isVisualEditorActive) return;
    e.preventDefault();
    e.stopPropagation();

    const el = e.currentTarget;
    window.handleCanvasElementClick(el);
  }

  // =========================================================================
  // 3. VISUAL INSPECTOR / QUICK-EDIT MODAL POPUP WINDOW
  // =========================================================================

  function mountInspectorModal() {
    if (!document.body || document.getElementById('visual-inspector-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'visual-inspector-modal';
    modal.className = 'hidden fixed inset-0 z-[115000] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200';
    modal.innerHTML = `
      <div id="visual-inspector-dialog" class="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/60 shadow-2xl shadow-emerald-500/20 text-slate-900 dark:text-white overflow-hidden">
        
        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div id="inspector-header-icon-box" class="w-9 h-9 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <span id="inspector-header-icon" class="material-symbols-outlined text-lg">tune</span>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 id="inspector-header-title" class="text-sm font-bold text-slate-900 dark:text-white">Component Quick-Edit</h3>
                <span id="inspector-header-type" class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30">HERO</span>
              </div>
              <div id="inspector-header-id" class="text-[10px] font-mono text-slate-500 dark:text-slate-400">#preview-section-sec_hero</div>
            </div>
          </div>

          <button onclick="window.closeVisualInspectorModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:hover:text-white text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer transition-all">✕</button>
        </div>

        <!-- Inspector Tabs (Component-Specific Adaptive Studio) -->
        <div class="px-6 pt-3 border-b border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-slate-950/30 flex items-center gap-1.5 overflow-x-auto text-xs shrink-0 select-none">
          <button onclick="window.switchInspectorTab('content')" id="tab-btn-content" class="px-3 py-1.5 rounded-t-xl font-bold font-mono border-b-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-white/60 dark:bg-transparent cursor-pointer whitespace-nowrap">
            📝 Content &amp; Text
          </button>
          <button onclick="window.switchInspectorTab('shape')" id="tab-btn-shape" class="px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap">
            📐 Shape &amp; Placement
          </button>
          <button onclick="window.switchInspectorTab('icons_video')" id="tab-btn-icons_video" class="px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap">
            ✨ Icons &amp; Video Banner
          </button>
          <button onclick="window.switchInspectorTab('style')" id="tab-btn-style" class="px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap">
            🎨 Color &amp; Style
          </button>
          <button onclick="window.switchInspectorTab('media')" id="tab-btn-media" class="px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap">
            🖼️ Supabase Upload
          </button>
          <button onclick="window.switchInspectorTab('advanced')" id="tab-btn-advanced" class="px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap">
            ⚙️ Component Specifics
          </button>
        </div>

        <!-- Tab Bodies (Scrollable) -->
        <div class="flex-1 p-6 overflow-y-auto space-y-5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
          
          <!-- TAB 1: CONTENT -->
          <div id="inspector-tab-content" class="space-y-4">
            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Headline / Primary Title</label>
              <input type="text" id="inspect-input-title" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500 focus:outline-none" />
            </div>

            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Subheadline / Description Content</label>
              <textarea id="inspect-input-desc" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500 focus:outline-none"></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Badge / Pill Tag</label>
                <input type="text" id="inspect-input-badge" placeholder="e.g. 35% OFF or GI TAGGED" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
              </div>
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Icon (Emoji or Material Symbol)</label>
                <input type="text" id="inspect-input-icon" placeholder="🏺 or star or local_shipping" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Primary CTA Button Label</label>
                <input type="text" id="inspect-input-cta1-text" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
              </div>
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Secondary CTA Button Label</label>
                <input type="text" id="inspect-input-cta2-text" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>

          <!-- TAB 2: SHAPE & PLACEMENT -->
          <div id="inspector-tab-shape" class="hidden space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Component Geometry &amp; Shape</label>
                <select id="inspect-component-shape" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="rounded-2xl">Modern Soft Squircle (16px)</option>
                  <option value="rounded-full">Full Ergonomic Pill (9999px)</option>
                  <option value="rounded-3xl">Luxe Curvature (24px)</option>
                  <option value="rounded-none">Sharp Minimalist (0px)</option>
                  <option value="rounded-tl-3xl rounded-br-3xl">Asymmetric Leaf / Guild Cut</option>
                </select>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Content Alignment &amp; Placing</label>
                <select id="inspect-content-align" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="left">Left Aligned (Standard Pro)</option>
                  <option value="center">Center Stage Hero (Centric)</option>
                  <option value="right">Right Aligned (Showcase Accent)</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Banner Height &amp; Aspect Ratio</label>
                <select id="inspect-banner-height" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="auto">Auto Adaptive Height</option>
                  <option value="half_banner">Half-Page Slide Banner (min-h-[420px])</option>
                  <option value="cinema_16_9">16:9 Cinema Widescreen</option>
                  <option value="full_viewport">Full Viewport Hero Stage (min-h-[580px])</option>
                  <option value="compact">Compact Ribbon Banner (min-h-[280px])</option>
                </select>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Glassmorphism &amp; Backdrop Blur</label>
                <select id="inspect-glass-effect" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="none">Solid Opaque (No Blur)</option>
                  <option value="subtle" selected>Frosted Glass (Blur 12px + 80% opacity)</option>
                  <option value="ultra">Ultra Sovereign Studio (Blur 24px + Rim Glow)</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">Padding &amp; Section Spacing</label>
              <div class="flex items-center gap-2">
                <button type="button" onclick="document.getElementById('inspect-spacing-preset').value='compact'" class="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-emerald-500 font-mono text-xs">Compact</button>
                <button type="button" onclick="document.getElementById('inspect-spacing-preset').value='comfortable'" class="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-emerald-500 font-mono text-xs">Comfortable</button>
                <button type="button" onclick="document.getElementById('inspect-spacing-preset').value='spacious'" class="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-emerald-500 font-mono text-xs">Spacious</button>
              </div>
              <input type="hidden" id="inspect-spacing-preset" value="comfortable" />
            </div>
          </div>

          <!-- TAB 3: ICONS & VIDEO BANNER -->
          <div id="inspector-tab-icons_video" class="hidden space-y-4">
            
            <!-- Icon Picker Presets -->
            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">Quick Icon Palette Picker</label>
              <div class="grid grid-cols-5 gap-2">
                ${[
                  { id: 'verified', label: 'Verified' },
                  { id: 'auto_awesome', label: 'Sparkle' },
                  { id: 'shopping_bag', label: 'Bag' },
                  { id: 'local_shipping', label: 'Courier' },
                  { id: 'star', label: 'Star' },
                  { id: 'spa', label: 'Vedic' },
                  { id: 'diamond', label: 'Luxe' },
                  { id: 'support_agent', label: 'Care' },
                  { id: 'bolt', label: 'Instant' },
                  { id: 'arrow_forward', label: 'CTA' }
                ].map(ic => `
                  <button type="button" onclick="document.getElementById('inspect-input-icon').value='${ic.id}'" class="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 flex flex-col items-center justify-center transition-all cursor-pointer">
                    <span class="material-symbols-outlined text-base text-emerald-600 dark:text-emerald-400">${ic.id}</span>
                    <span class="text-[9px] font-mono mt-0.5 truncate">${ic.label}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- Video Banner Reel Controller -->
            <div class="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-500/30 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-indigo-900 dark:text-indigo-400 font-mono uppercase flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm">videocam</span>
                  Background Video Banner &amp; Reel Embed
                </span>
                <label class="flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                  <input type="checkbox" id="inspect-video-enabled" class="rounded text-indigo-600 focus:ring-0" />
                  <span>Enable Video</span>
                </label>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Direct MP4 or YouTube Embed URL</label>
                <input type="text" id="inspect-video-url" placeholder="https://cdn.example.com/craft-loom.mp4 or https://youtube.com/embed/..." class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400" />
              </div>

              <div class="grid grid-cols-3 gap-2 text-xs">
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" id="inspect-video-autoplay" checked class="rounded text-indigo-600" />
                  <span>Autoplay</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" id="inspect-video-loop" checked class="rounded text-indigo-600" />
                  <span>Loop</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" id="inspect-video-mute" checked class="rounded text-indigo-600" />
                  <span>Mute Audio</span>
                </label>
              </div>
            </div>
          </div>

          <!-- TAB 2: COLOR & STYLE -->
          <div id="inspector-tab-style" class="hidden space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">Foreground Text Color</label>
                <div class="flex items-center gap-2">
                  <input type="color" id="inspect-color-fg" value="#ffffff" onchange="document.getElementById('inspect-color-fg-text').value = this.value" class="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer" />
                  <input type="text" id="inspect-color-fg-text" value="#ffffff" oninput="document.getElementById('inspect-color-fg').value = this.value" class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono" />
                </div>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">Background Fill Color</label>
                <div class="flex items-center gap-2">
                  <input type="color" id="inspect-color-bg" value="#059669" onchange="document.getElementById('inspect-color-bg-text').value = this.value" class="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer" />
                  <input type="text" id="inspect-color-bg-text" value="#059669" oninput="document.getElementById('inspect-color-bg').value = this.value" class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono" />
                </div>
              </div>
            </div>

            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">Font Size Scale</label>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button type="button" onclick="window.setInspectorFontSize('12px')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-mono font-bold cursor-pointer">12px Sm</button>
                <button type="button" onclick="window.setInspectorFontSize('14px')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-mono font-bold cursor-pointer">14px Base</button>
                <button type="button" onclick="window.setInspectorFontSize('18px')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-mono font-bold cursor-pointer">18px Lg</button>
                <button type="button" onclick="window.setInspectorFontSize('24px')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-mono font-bold cursor-pointer">24px XL</button>
                <button type="button" onclick="window.setInspectorFontSize('36px')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-mono font-bold cursor-pointer">36px 2XL</button>
              </div>
              <input type="hidden" id="inspect-font-size-val" value="" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Border Radius</label>
                <select id="inspect-border-radius" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="rounded-none">Square (0px)</option>
                  <option value="rounded-xl">Rounded (12px)</option>
                  <option value="rounded-2xl" selected>Comfortable (16px)</option>
                  <option value="rounded-3xl">Pill Curve (24px)</option>
                  <option value="rounded-full">Full Pill (9999px)</option>
                </select>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Elevation &amp; Shadow</label>
                <select id="inspect-shadow-preset" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <option value="shadow-none">Flat (No Shadow)</option>
                  <option value="shadow-md">Soft Elevation</option>
                  <option value="shadow-xl" selected>Deep Luxury</option>
                  <option value="shadow-2xl">Ultra Sovereign 2XL</option>
                </select>
              </div>
            </div>
          </div>

          <!-- TAB 3: MEDIA & SUPABASE STORAGE UPLOAD -->
          <div id="inspector-tab-media" class="hidden space-y-4">
            
            <!-- Supabase Storage File Upload Card -->
            <div class="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-emerald-800 dark:text-emerald-400 font-mono uppercase flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm">cloud_upload</span>
                  Supabase Storage Direct Upload
                </span>
                <span class="text-[10px] font-mono text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-500/40">store_assets/${window.currentStoreId}</span>
              </div>
              <p class="text-[11px] text-slate-700 dark:text-slate-300">Upload custom logo, high-res hero banners, or product photos directly into your isolated Supabase bucket.</p>
              
              <div class="flex items-center gap-2">
                <input type="file" id="inspect-file-input" accept="image/*,.pdf" onchange="window.handleInspectorFileUpload(event)" class="text-xs text-slate-700 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-500 file:text-slate-950 hover:file:bg-emerald-400 file:cursor-pointer cursor-pointer" />
                <span id="inspect-upload-spinner" class="hidden text-emerald-600 dark:text-emerald-400 animate-spin material-symbols-outlined text-base">progress_activity</span>
              </div>
            </div>

            <!-- Image URL Manual Input -->
            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Image CDN URL</label>
              <input type="text" id="inspect-input-image-url" placeholder="https://..." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
            </div>

            <!-- Stock Presets Picker -->
            <div>
              <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-2">Curated Heritage Stock Presets</label>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                ${STOCK_PRESETS.map((p, idx) => `
                  <button type="button" onclick="window.selectStockPreset(${idx})" class="p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-left transition-all group cursor-pointer flex flex-col justify-between">
                    <img src="${p.url}" alt="${p.name}" class="w-full h-16 object-cover rounded-lg mb-1.5 group-hover:scale-102 transition-transform" />
                    <span class="text-[10px] font-bold text-slate-900 dark:text-white truncate">${p.name}</span>
                    <span class="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">${p.tag}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- TAB 4: COMPONENT SPECIFICS -->
          <div id="inspector-tab-advanced" class="hidden space-y-4">
            
            <!-- Category Management Panel -->
            <div id="inspector-advanced-category" class="space-y-3">
              <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-mono uppercase block">Category Strip Controls</span>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Category Title</label>
                  <input type="text" id="inspect-cat-title" placeholder="e.g. Kashmiri Shawls" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">SKU Count Label</label>
                  <input type="text" id="inspect-cat-skus" placeholder="18 SKUs" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
              </div>
              <button type="button" onclick="window.addNewCategoryToStrip()" class="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 cursor-pointer">+ Add Category Pill</button>
            </div>

            <!-- Product Card Management Panel -->
            <div id="inspector-advanced-product" class="space-y-3">
              <span class="text-xs font-bold text-amber-700 dark:text-amber-400 font-mono uppercase block">Product Price &amp; Discount Tag</span>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Selling Price (₹)</label>
                  <input type="number" id="inspect-prod-price" placeholder="1299" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Original MRP (₹)</label>
                  <input type="number" id="inspect-prod-mrp" placeholder="1999" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Discount Tag Text</label>
                  <input type="text" id="inspect-prod-discount-tag" placeholder="35% OFF" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Star Rating (1-5)</label>
                  <input type="text" id="inspect-prod-rating" placeholder="★ 4.9 (128)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
              </div>
            </div>

            <!-- Store Map & Location Panel -->
            <div id="inspector-advanced-map" class="space-y-3">
              <span class="text-xs font-bold text-cyan-700 dark:text-cyan-400 font-mono uppercase block">Store Location &amp; Workshop Placement</span>
              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Physical Studio Address</label>
                <input type="text" id="inspect-map-address" placeholder="Johari Bazaar, Near Hawa Mahal, Jaipur, Rajasthan 302003" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Working Hours</label>
                  <input type="text" id="inspect-map-hours" placeholder="Open Today: 10:00 AM - 8:30 PM IST" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Location Pin Name</label>
                  <input type="text" id="inspect-map-pin" placeholder="Jaipur Craft Guild Studio" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400" />
                </div>
              </div>
            </div>

            <!-- Social Media Placement Panel -->
            <div id="inspector-advanced-social" class="space-y-3">
              <span class="text-xs font-bold text-pink-700 dark:text-pink-400 font-mono uppercase block">Social Media Handles</span>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">WhatsApp (+91)</label>
                  <input type="text" id="inspect-social-wa" placeholder="+91 98223 99887" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-900 dark:text-white font-mono placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Instagram (@)</label>
                  <input type="text" id="inspect-social-ig" placeholder="https://instagram.com/artisancrafts" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-900 dark:text-white font-mono placeholder-slate-400" />
                </div>
              </div>
            </div>

            <!-- Independent Footer Components Editor Panel -->
            <div id="inspector-advanced-footer" class="space-y-3 border-t border-slate-200 dark:border-white/10 pt-3">
              <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-mono uppercase block flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm">call_to_action</span>
                <span>Independent Footer Blocks &amp; Compliance Studio</span>
              </span>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Brand Heritage Story &amp; Mission</label>
                <textarea id="inspect-footer-story" rows="2" placeholder="Preserving indigenous Rajasthan and Kashmir artforms through transparent digital commerce..." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400"></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">GSTIN &amp; GI Cluster Registration</label>
                  <input type="text" id="inspect-footer-gstin" placeholder="Registered GI Cluster • GSTIN: 08AAACA1122D1ZP" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400" />
                </div>
                <div>
                  <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Customer Helpline &amp; Email</label>
                  <input type="text" id="inspect-footer-contact" placeholder="Customer Care: +91 141 289 0041 • priya@artisancrafts.in" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono placeholder-slate-400" />
                </div>
              </div>

              <div>
                <label class="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Legal Statutory Copyright &amp; Year</label>
                <input type="text" id="inspect-footer-copyright" placeholder="© 2026 ArtisanCrafts by Priya | Powered by SellerHub Bharat OS." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400" />
              </div>
            </div>

          </div>

        </div>

        <!-- Modal Footer Actions -->
        <div class="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between gap-3 shrink-0">
          <button type="button" onclick="window.deleteActiveInspectedElement()" class="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-500 hover:text-white dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm">delete</span>
            <span>Hide / Delete Block</span>
          </button>

          <div class="flex items-center gap-2">
            <button type="button" onclick="window.closeVisualInspectorModal()" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer">Cancel</button>
            <button type="button" onclick="window.applyInspectorChanges()" class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm">save</span>
              <span>Apply &amp; Sync Live ↗</span>
            </button>
          </div>
        </div>

      </div>
    `;

    document.body.appendChild(modal);
  }

  window.switchInspectorTab = function (tabName) {
    const tabs = ['content', 'shape', 'icons_video', 'style', 'media', 'advanced'];
    tabs.forEach(t => {
      const panel = document.getElementById(`inspector-tab-${t}`);
      const btn = document.getElementById(`tab-btn-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tabName);
      if (btn) {
        if (t === tabName) {
          btn.className = 'px-3 py-1.5 rounded-t-xl font-bold font-mono border-b-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-white/60 dark:bg-transparent cursor-pointer whitespace-nowrap';
        } else {
          btn.className = 'px-3 py-1.5 rounded-t-xl font-bold font-mono text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 cursor-pointer whitespace-nowrap';
        }
      }
    });
  };

  window.openVisualInspectorForElement = function (targetEl) {
    if (typeof targetEl === 'string') {
      targetEl = document.getElementById(targetEl);
    }
    if (!targetEl) return;

    window.activeInspectedElement = targetEl;
    mountInspectorModal();

    const modal = document.getElementById('visual-inspector-modal');
    const headerTitle = document.getElementById('inspector-header-title');
    const headerType = document.getElementById('inspector-header-type');
    const headerId = document.getElementById('inspector-header-id');
    const headerIcon = document.getElementById('inspector-header-icon');

    const meta = getElementFriendlyMeta(targetEl);
    if (!targetEl.id) {
      targetEl.id = `el_${meta.type}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`;
    }
    targetEl.setAttribute('data-component-name', meta.name);
    targetEl.setAttribute('data-component-type', meta.type);
    targetEl.setAttribute('data-component-icon', meta.icon);

    const componentName = meta.name;
    const componentType = meta.type;
    const componentIcon = meta.icon;

    if (headerTitle) headerTitle.textContent = componentName;
    if (headerType) headerType.textContent = componentType.toUpperCase();
    if (headerId) headerId.textContent = `#${targetEl.id}`;
    if (headerIcon) headerIcon.textContent = componentIcon;

    // Populate Current Element Content
    const titleInput = document.getElementById('inspect-input-title');
    const descInput = document.getElementById('inspect-input-desc');
    const badgeInput = document.getElementById('inspect-input-badge');
    const cta1Input = document.getElementById('inspect-input-cta1-text');
    const cta2Input = document.getElementById('inspect-input-cta2-text');
    const imgUrlInput = document.getElementById('inspect-input-image-url');

    // Extract title text from current element or its heading
    let currentTitle = '';
    const headingEl = targetEl.querySelector('h1, h2, h3, h4') || (['H1', 'H2', 'H3', 'H4'].includes(targetEl.tagName) ? targetEl : null);
    if (headingEl) {
      currentTitle = headingEl.innerText.trim();
    } else if (targetEl.tagName === 'P' || targetEl.tagName === 'SPAN' || targetEl.tagName === 'BUTTON' || targetEl.tagName === 'A') {
      currentTitle = targetEl.innerText.trim();
    }
    if (titleInput) titleInput.value = currentTitle;

    // Extract description text
    let currentDesc = '';
    const pEl = targetEl.querySelector('p') || (targetEl.tagName === 'P' ? targetEl : null);
    if (pEl) currentDesc = pEl.innerText.trim();
    if (descInput) descInput.value = currentDesc;

    // Extract badge
    const badgeEl = targetEl.querySelector('span.rounded-full, span.rounded-md');
    if (badgeInput) badgeInput.value = badgeEl ? badgeEl.innerText.trim() : '';

    // Extract image if present or background-image
    const imgEl = targetEl.tagName === 'IMG' ? targetEl : targetEl.querySelector('img');
    if (imgUrlInput) {
      if (imgEl && imgEl.src) imgUrlInput.value = imgEl.src;
      else if (targetEl.style.backgroundImage) {
        const bgMatch = targetEl.style.backgroundImage.match(/url\(["']?([^"']*)["']?\)/);
        if (bgMatch && bgMatch[1]) imgUrlInput.value = bgMatch[1];
      }
    }

    // Extract video if present
    const vidEl = targetEl.tagName === 'VIDEO' ? targetEl : targetEl.querySelector('video');
    const vidUrlInput = document.getElementById('inspect-video-url');
    const vidEnabledCheck = document.getElementById('inspect-video-enabled');
    if (vidEl && vidUrlInput) {
      vidUrlInput.value = vidEl.src || vidEl.currentSrc || '';
      if (vidEnabledCheck) vidEnabledCheck.checked = true;
    }

    // Extract computed colors
    try {
      const computed = window.getComputedStyle(targetEl);
      if (computed) {
        const rgbToHex = function (rgb) {
          if (!rgb || rgb === 'transparent' || rgb.startsWith('rgba(0, 0, 0, 0)')) return '';
          const m = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
          if (!m) return '';
          return '#' + [m[1], m[2], m[3]].map(x => {
            const hex = parseInt(x).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
          }).join('');
        };
        const fgHex = rgbToHex(computed.color);
        if (fgHex) {
          const fgEl = document.getElementById('inspect-color-fg');
          const fgText = document.getElementById('inspect-color-fg-text');
          if (fgEl) fgEl.value = fgHex;
          if (fgText) fgText.value = fgHex;
        }
        const bgHex = rgbToHex(computed.backgroundColor);
        if (bgHex) {
          const bgEl = document.getElementById('inspect-color-bg');
          const bgText = document.getElementById('inspect-color-bg-text');
          if (bgEl) bgEl.value = bgHex;
          if (bgText) bgText.value = bgHex;
        }
      }
    } catch (e) {}

    // Extract buttons
    const btn1 = targetEl.querySelector('button, a') || (['BUTTON', 'A'].includes(targetEl.tagName) ? targetEl : null);
    if (cta1Input && btn1) cta1Input.value = btn1.innerText.trim();

    // Populate Independent Footer Fields if footer element
    const footerStoryInput = document.getElementById('inspect-footer-story');
    const footerGstinInput = document.getElementById('inspect-footer-gstin');
    const footerCopyrightInput = document.getElementById('inspect-footer-copyright');

    const fsEl = document.getElementById('preview-footer-brand-story');
    if (footerStoryInput && fsEl) footerStoryInput.value = fsEl.innerText.trim();

    const fgEl = document.getElementById('preview-footer-gstin');
    if (footerGstinInput && fgEl) footerGstinInput.value = fgEl.innerText.trim();

    const fcEl = document.getElementById('preview-footer-copyright');
    if (footerCopyrightInput && fcEl) footerCopyrightInput.value = fcEl.innerText.trim();

    // Show appropriate advanced sub-panel
    const catPanel = document.getElementById('inspector-advanced-category');
    const prodPanel = document.getElementById('inspector-advanced-product');
    const mapPanel = document.getElementById('inspector-advanced-map');
    const socialPanel = document.getElementById('inspector-advanced-social');
    const footerPanel = document.getElementById('inspector-advanced-footer');

    if (catPanel) catPanel.classList.toggle('hidden', !componentType.includes('categor'));
    if (prodPanel) prodPanel.classList.toggle('hidden', !componentType.includes('product'));
    if (mapPanel) mapPanel.classList.toggle('hidden', !componentType.includes('map'));
    if (socialPanel) socialPanel.classList.toggle('hidden', !componentType.includes('footer') && !componentType.includes('social'));
    if (footerPanel) footerPanel.classList.toggle('hidden', !componentType.includes('footer'));

    // Adaptive default tab opening
    if (vidEl || targetEl.tagName === 'VIDEO') {
      window.switchInspectorTab('icons_video');
    } else if (imgEl || targetEl.tagName === 'IMG') {
      window.switchInspectorTab('media');
    } else if (componentType.includes('hero') || componentType.includes('slider') || componentType.includes('banner')) {
      window.switchInspectorTab('shape');
    } else if (componentType.includes('footer')) {
      window.switchInspectorTab('advanced');
    } else if (componentType.includes('button') || componentType.includes('cta') || targetEl.tagName === 'BUTTON' || targetEl.tagName === 'A') {
      window.switchInspectorTab('content');
    } else {
      window.switchInspectorTab('content');
    }

    if (modal) modal.classList.remove('hidden');
    if (typeof window.openComponentInspectorSidebar === 'function') {
      window.openComponentInspectorSidebar(null, targetEl);
    }
  };

  window.closeVisualInspectorModal = function () {
    const modal = document.getElementById('visual-inspector-modal');
    if (modal) modal.classList.add('hidden');
    window.activeInspectedElement = null;
  };

  window.setInspectorFontSize = function (size) {
    const hidden = document.getElementById('inspect-font-size-val');
    if (hidden) hidden.value = size;
    if (window.activeInspectedElement) {
      window.activeInspectedElement.style.fontSize = size;
    }
  };

  window.selectStockPreset = function (idx) {
    const preset = STOCK_PRESETS[idx];
    if (!preset) return;

    const imgInput = document.getElementById('inspect-input-image-url');
    if (imgInput) imgInput.value = preset.url;

    const titleInput = document.getElementById('inspect-input-title');
    if (titleInput) titleInput.value = preset.name;

    const badgeInput = document.getElementById('inspect-input-badge');
    if (badgeInput) badgeInput.value = preset.tag;

    if (window.sellerShowToast) {
      window.sellerShowToast(`Selected stock preset: ${preset.name}`, 'image');
    }
  };

  // =========================================================================
  // 4. HYBRID STORAGE ASSET UPLOAD CONTROLLER & ASSETS LIBRARY WINDOW
  // =========================================================================

  window.handleInspectorFileUpload = async function (e, forcedType) {
    const file = e.target.files?.[0];
    if (!file) return;

    const spinner = document.getElementById('inspect-upload-spinner');
    if (spinner) spinner.classList.remove('hidden');

    try {
      const reader = new FileReader();
      reader.onload = async function (evt) {
        const base64Data = evt.target.result;
        const storeId = window.getActiveStoreId();

        const isVideo = file.type.startsWith('video/') ||
          /\.(mp4|webm|mov|mkv|avi|flv|wmv)$/i.test(file.name) ||
          forcedType === 'videos';

        const assetType = isVideo ? 'videos' : file.type.includes('pdf') ? 'pdfs' : 'images';
        const mimeType = isVideo && (!file.type || file.type === 'application/octet-stream') ? 'video/mp4' : (file.type || 'image/png');

        const res = await fetch(`/api/seller/${storeId}/upload-asset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            fileData: base64Data,
            assetType,
            mimeType,
            metadata: { componentId: window.activeInspectedElement?.id, isVideo }
          })
        });

        const data = await res.json();
        if (spinner) spinner.classList.add('hidden');

        if (data.success && data.publicUrl) {
          if (isVideo) {
            const vidUrlInput = document.getElementById('inspect-video-url');
            if (vidUrlInput) vidUrlInput.value = data.publicUrl;
            const vidCheck = document.getElementById('inspect-video-enabled');
            if (vidCheck) vidCheck.checked = true;

            // Immediately inject or update video in active element
            if (window.activeInspectedElement) {
              const el = window.activeInspectedElement;
              let vidEl = el.querySelector('video');
              if (!vidEl) {
                vidEl = document.createElement('video');
                vidEl.className = 'w-full h-full object-cover rounded-inherit';
                vidEl.autoplay = true;
                vidEl.loop = true;
                vidEl.muted = true;
                vidEl.playsInline = true;
                el.appendChild(vidEl);
              }
              vidEl.src = data.publicUrl;
            }

            if (window.sellerShowToast) {
              window.sellerShowToast(`🎥 Video saved locally to seller folder: uploads/${storeId}/videos/ (0% cloud bandwidth cost) & synced live!`, 'movie');
            }
          } else {
            const imgUrlInput = document.getElementById('inspect-input-image-url');
            if (imgUrlInput) imgUrlInput.value = data.publicUrl;

            if (window.activeAssetTargetInputId) {
              const targetInput = document.getElementById(window.activeAssetTargetInputId);
              if (targetInput) {
                targetInput.value = data.publicUrl;
                targetInput.dispatchEvent(new Event('input', { bubbles: true }));
              }
            }

            // Immediately update preview in DOM for both IMG and container background
            if (window.activeInspectedElement) {
              const el = window.activeInspectedElement;
              if (el.tagName === 'IMG') {
                el.src = data.publicUrl;
              } else {
                const imgEl = el.querySelector('img') || document.getElementById('preview-hero-img') || document.getElementById('hero-image');
                if (imgEl) imgEl.src = data.publicUrl;
                el.style.backgroundImage = `url("${data.publicUrl}")`;
                el.style.backgroundSize = 'cover';
                el.style.backgroundPosition = 'center';
              }
            }

            if (window.sellerShowToast) {
              window.sellerShowToast(`🖼️ Image uploaded to Supabase Storage & synced live: ${data.publicUrl}`, 'cloud_done');
            }
          }

          // Trigger cross-window and theme studio real-time events
          window.dispatchEvent(new CustomEvent('store-asset-uploaded', { detail: data }));
          window.dispatchEvent(new CustomEvent('theme-code-synced', { detail: data }));

          // If Assets Library Modal is currently open, refresh its grid immediately
          if (document.getElementById('store-assets-library-modal') && !document.getElementById('store-assets-library-modal').classList.contains('hidden')) {
            window.loadStoreAssetsInModal();
          }
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      if (spinner) spinner.classList.add('hidden');
      console.error('[UploadError]:', err);
    }
  };

  window.openQuickAssetUploadModal = function (type = 'images', targetInputId = null) {
    window.activeAssetTargetInputId = targetInputId;
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    if (type === 'videos') {
      fileInput.accept = 'video/*,.mp4,.webm,.mov,.mkv';
    } else {
      fileInput.accept = 'image/*,.pdf';
    }
    fileInput.onchange = function (e) {
      window.handleInspectorFileUpload(e, type);
    };
    fileInput.click();
  };

  // =========================================================================
  // 4b. SOVEREIGN ASSETS LIBRARY MODAL (IMAGES, LOCAL VIDEOS & DOCUMENTS)
  // =========================================================================

  window.mountAssetsLibraryModal = function () {
    if (!document.body || document.getElementById('store-assets-library-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'store-assets-library-modal';
    modal.className = 'hidden fixed inset-0 z-[120000] flex items-center justify-center p-4 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200';
    modal.innerHTML = `
      <div class="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border-2 border-indigo-500/50 shadow-2xl shadow-indigo-500/20 text-slate-900 dark:text-white overflow-hidden">
        
        <!-- Header -->
        <div class="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <span class="material-symbols-outlined text-xl">photo_library</span>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-slate-900 dark:text-white">Store Sovereign Assets Library</h3>
                <span id="assets-total-badge" class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-500/30">0 ASSETS</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Hybrid Storage: Videos saved locally to seller disk (0% bandwidth cost) • Images &amp; PDFs in Supabase cloud</p>
            </div>
          </div>
          <button onclick="window.closeStoreAssetsLibraryModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:hover:text-white text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer transition-all">✕</button>
        </div>

        <!-- Filter Tabs & Quick Uploader Bar -->
        <div class="px-6 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-100/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div class="flex items-center gap-1.5 text-xs font-mono font-bold" id="assets-filter-tabs">
            <button onclick="window.filterAssetsModal('all')" id="asset-tab-all" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white shadow-sm cursor-pointer">All Assets</button>
            <button onclick="window.filterAssetsModal('images')" id="asset-tab-images" class="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 cursor-pointer">🖼️ Images (Supabase)</button>
            <button onclick="window.filterAssetsModal('videos')" id="asset-tab-videos" class="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 cursor-pointer">🎥 Videos (Local Disk)</button>
            <button onclick="window.filterAssetsModal('pdfs')" id="asset-tab-pdfs" class="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 cursor-pointer">📄 Invoices &amp; Docs</button>
          </div>

          <!-- Direct Upload Dropzone Buttons -->
          <div class="flex items-center gap-2">
            <label class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow-sm">
              <span class="material-symbols-outlined text-sm">cloud_upload</span>
              <span>+ Upload Image (Cloud)</span>
              <input type="file" accept="image/*" class="hidden" onchange="window.handleInspectorFileUpload(event, 'images')" />
            </label>

            <label class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow-sm">
              <span class="material-symbols-outlined text-sm">videocam</span>
              <span>+ Upload Video (Local)</span>
              <input type="file" accept="video/*,.mp4,.webm,.mov,.mkv" class="hidden" onchange="window.handleInspectorFileUpload(event, 'videos')" />
            </label>
          </div>
        </div>

        <!-- Asset Grid Container (Scrollable) -->
        <div class="flex-1 p-6 overflow-y-auto bg-slate-50/50 dark:bg-slate-900/50">
          <div id="assets-modal-grid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            <div class="col-span-full py-12 text-center text-slate-400 font-mono text-xs">Loading store assets...</div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-6 py-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span class="font-mono text-[11px]">Storage isolated per store: <strong class="text-slate-900 dark:text-white" id="assets-modal-store-label">store_artisan_01</strong></span>
          <button onclick="window.closeStoreAssetsLibraryModal()" class="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 font-bold cursor-pointer">Close</button>
        </div>

      </div>
    `;

    document.body.appendChild(modal);
  };

  window._allStoreAssetsCache = [];
  window._currentAssetFilter = 'all';

  window.openStoreAssetsLibraryModal = function (filterType = 'all') {
    window.mountAssetsLibraryModal();
    const modal = document.getElementById('store-assets-library-modal');
    if (modal) modal.classList.remove('hidden');

    const storeLabel = document.getElementById('assets-modal-store-label');
    if (storeLabel) storeLabel.textContent = window.currentStoreId || 'store_artisan_01';

    window.filterAssetsModal(filterType);
    window.loadStoreAssetsInModal();
  };

  window.closeStoreAssetsLibraryModal = function () {
    const modal = document.getElementById('store-assets-library-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.filterAssetsModal = function (type) {
    window._currentAssetFilter = type;
    const tabs = ['all', 'images', 'videos', 'pdfs'];
    tabs.forEach(t => {
      const btn = document.getElementById(`asset-tab-${t}`);
      if (btn) {
        if (t === type) {
          btn.className = 'px-3 py-1.5 rounded-xl bg-indigo-600 text-white shadow-sm cursor-pointer';
        } else {
          btn.className = 'px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 cursor-pointer';
        }
      }
    });
    window.renderAssetsModalGrid();
  };

  window.loadStoreAssetsInModal = async function () {
    const storeId = window.getActiveStoreId();
    try {
      const res = await fetch(`/api/seller/${storeId}/assets`);
      if (!res.ok) return;
      const data = await res.json();
      window._allStoreAssetsCache = data.assets || [];
      const badge = document.getElementById('assets-total-badge');
      if (badge) badge.textContent = `${window._allStoreAssetsCache.length} ASSETS`;
      window.renderAssetsModalGrid();
    } catch (err) {
      console.error('[loadStoreAssets error]:', err);
    }
  };

  window.renderAssetsModalGrid = function () {
    const grid = document.getElementById('assets-modal-grid');
    if (!grid) return;

    let filtered = window._allStoreAssetsCache || [];
    if (window._currentAssetFilter === 'images') {
      filtered = filtered.filter(a => a.asset_type === 'images' || a.asset_type === 'logos' || a.asset_type === 'banners' || a.mime_type?.startsWith('image/'));
    } else if (window._currentAssetFilter === 'videos') {
      filtered = filtered.filter(a => a.asset_type === 'videos' || a.mime_type?.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(a.file_name));
    } else if (window._currentAssetFilter === 'pdfs') {
      filtered = filtered.filter(a => a.asset_type === 'pdfs' || a.asset_type === 'invoices' || a.file_name?.endsWith('.pdf'));
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-16 text-center text-slate-400 font-mono text-xs space-y-2">
          <span class="material-symbols-outlined text-3xl opacity-50">folder_open</span>
          <div>No ${window._currentAssetFilter === 'all' ? '' : window._currentAssetFilter} assets found in store library yet.</div>
          <div class="text-[11px] text-slate-500">Upload your first image to Supabase storage or video to local seller directory using the buttons above!</div>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(a => {
      const isVideo = a.asset_type === 'videos' || a.mime_type?.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(a.file_name);
      const isPdf = a.file_name?.endsWith('.pdf') || a.mime_type?.includes('pdf');
      const isLocal = a.storage_type === 'local_disk' || a.storage_type === 'local_cache' || isVideo;
      const storageBadge = isLocal
        ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">Local Disk</span>'
        : '<span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Supabase Cloud</span>';

      const sizeStr = a.size_bytes ? `${Math.round(a.size_bytes / 1024)} KB` : '';

      let mediaPreview = '';
      if (isVideo) {
        mediaPreview = `
          <div class="relative w-full h-28 bg-slate-950 rounded-xl overflow-hidden group/vid flex items-center justify-center">
            <video src="${a.public_url}" class="w-full h-full object-cover" muted></video>
            <div class="absolute inset-0 bg-black/40 flex items-center justify-center group-hover/vid:bg-black/20 transition-all">
              <span class="material-symbols-outlined text-3xl text-amber-400">play_circle</span>
            </div>
          </div>
        `;
      } else if (isPdf) {
        mediaPreview = `
          <div class="w-full h-28 bg-rose-500/10 rounded-xl flex flex-col items-center justify-center text-rose-500">
            <span class="material-symbols-outlined text-4xl">description</span>
            <span class="text-[10px] font-mono font-bold mt-1">PDF DOCUMENT</span>
          </div>
        `;
      } else {
        mediaPreview = `
          <img src="${a.public_url}" alt="${a.file_name}" class="w-full h-28 object-cover rounded-xl bg-slate-100 dark:bg-slate-800 hover:scale-102 transition-transform" />
        `;
      }

      return `
        <div class="p-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 shadow-sm flex flex-col justify-between transition-all group">
          <div>
            ${mediaPreview}
            <div class="mt-2 flex items-center justify-between gap-1">
              ${storageBadge}
              <span class="text-[9px] font-mono text-slate-400">${sizeStr}</span>
            </div>
            <div class="mt-1 text-xs font-bold text-slate-900 dark:text-white truncate" title="${a.file_name}">${a.file_name}</div>
          </div>

          <div class="mt-3 pt-2 border-t border-slate-100 dark:border-white/10 flex items-center gap-1.5">
            <button onclick="window.insertAssetIntoInspected('${a.public_url}', '${a.mime_type || ''}')" class="flex-1 py-1 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] transition-all cursor-pointer text-center" title="Apply to currently inspected element">Insert ↗</button>
            <button onclick="navigator.clipboard.writeText('${a.public_url}'); window.sellerShowToast && window.sellerShowToast('URL copied to clipboard!', 'content_copy');" class="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 text-[10px] cursor-pointer" title="Copy URL">
              <span class="material-symbols-outlined text-xs">content_copy</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.insertAssetIntoInspected = function (url, mimeType) {
    const isVideo = (mimeType && mimeType.startsWith('video/')) || /\.(mp4|webm|mov)$/i.test(url);

    if (isVideo) {
      const vidInput = document.getElementById('inspect-video-url');
      if (vidInput) vidInput.value = url;
      const vidCheck = document.getElementById('inspect-video-enabled');
      if (vidCheck) vidCheck.checked = true;

      if (window.activeInspectedElement) {
        const el = window.activeInspectedElement;
        let vidEl = el.querySelector('video');
        if (!vidEl) {
          vidEl = document.createElement('video');
          vidEl.className = 'w-full h-full object-cover rounded-inherit';
          vidEl.autoplay = true;
          vidEl.loop = true;
          vidEl.muted = true;
          vidEl.playsInline = true;
          el.appendChild(vidEl);
        }
        vidEl.src = url;
      }
    } else {
      const imgInput = document.getElementById('inspect-input-image-url');
      if (imgInput) imgInput.value = url;

      if (window.activeInspectedElement) {
        const el = window.activeInspectedElement;
        if (el.tagName === 'IMG') {
          el.src = url;
        } else {
          const imgEl = el.querySelector('img') || document.getElementById('preview-hero-img') || document.getElementById('hero-image');
          if (imgEl) imgEl.src = url;
          el.style.backgroundImage = `url("${url}")`;
          el.style.backgroundSize = 'cover';
          el.style.backgroundPosition = 'center';
        }
      }
    }

    window.closeStoreAssetsLibraryModal();
    if (window.sellerShowToast) {
      window.sellerShowToast(`Asset inserted into component: ${url}`, 'check_circle');
    }
  };

  // =========================================================================
  // 5. APPLY TWEAKS TO DOM & SILENT REAL-TIME SYNC
  // =========================================================================

  window.applyInspectorChanges = async function () {
    const el = window.activeInspectedElement;
    if (!el) {
      window.closeVisualInspectorModal();
      return;
    }

    const titleVal = document.getElementById('inspect-input-title')?.value;
    const descVal = document.getElementById('inspect-input-desc')?.value;
    const badgeVal = document.getElementById('inspect-input-badge')?.value;
    const cta1Val = document.getElementById('inspect-input-cta1-text')?.value;
    const cta2Val = document.getElementById('inspect-input-cta2-text')?.value;
    const imgUrlVal = document.getElementById('inspect-input-image-url')?.value;
    const fgColorVal = document.getElementById('inspect-color-fg')?.value;
    const bgColorVal = document.getElementById('inspect-color-bg')?.value;
    const fontSizeVal = document.getElementById('inspect-font-size-val')?.value;
    const iconVal = document.getElementById('inspect-input-icon')?.value;
    const shapeVal = document.getElementById('inspect-component-shape')?.value;
    const alignVal = document.getElementById('inspect-content-align')?.value;
    const bannerHeightVal = document.getElementById('inspect-banner-height')?.value;
    const glassVal = document.getElementById('inspect-glass-effect')?.value;
    const videoUrlVal = document.getElementById('inspect-video-url')?.value;
    const videoEnabled = document.getElementById('inspect-video-enabled')?.checked;

    // Independent Footer fields
    const footerStoryVal = document.getElementById('inspect-footer-story')?.value;
    const footerGstinVal = document.getElementById('inspect-footer-gstin')?.value;
    const footerContactVal = document.getElementById('inspect-footer-contact')?.value;
    const footerCopyrightVal = document.getElementById('inspect-footer-copyright')?.value;

    // 1. Live DOM Modifications
    if (titleVal) {
      const heading = el.querySelector('h1, h2, h3, h4');
      if (heading) heading.innerText = titleVal;
      else if (el.childNodes.length === 1) el.innerText = titleVal;
      else el.setAttribute('data-title-override', titleVal);
    }

    if (descVal) {
      const p = el.querySelector('p');
      if (p) p.innerText = descVal;
    }

    if (badgeVal) {
      const b = el.querySelector('span.rounded-full, span.rounded-md, [id*="badge"]');
      if (b) b.innerText = badgeVal;
    }

    if (imgUrlVal) {
      if (el.tagName === 'IMG') {
        el.src = imgUrlVal;
      } else {
        const img = el.querySelector('img') || document.getElementById('preview-hero-img') || document.getElementById('hero-image');
        if (img) img.src = imgUrlVal;
        el.style.backgroundImage = `url("${imgUrlVal}")`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      }
    }

    if (cta1Val) {
      const btn1 = el.querySelector('button, a');
      if (btn1) {
        const iconSpan = btn1.querySelector('.material-symbols-outlined');
        btn1.innerHTML = `<span>${cta1Val}</span>${iconSpan ? iconSpan.outerHTML : ''}`;
      }
    }

    if (cta2Val) {
      const btn2 = el.querySelectorAll('button, a')[1];
      if (btn2) btn2.innerText = cta2Val;
    }

    if (fgColorVal) el.style.color = fgColorVal;
    if (bgColorVal) el.style.backgroundColor = bgColorVal;
    if (fontSizeVal) el.style.fontSize = fontSizeVal;

    // Geometry, Shape & Alignment
    if (shapeVal) {
      el.classList.remove('rounded-none', 'rounded-xl', 'rounded-2xl', 'rounded-3xl', 'rounded-full', 'rounded-tl-3xl', 'rounded-br-3xl');
      if (shapeVal !== 'rounded-none') el.classList.add(shapeVal);
    }

    if (alignVal) {
      el.classList.remove('text-left', 'text-center', 'text-right');
      el.classList.add(`text-${alignVal}`);
    }

    if (glassVal === 'subtle') {
      el.style.backdropFilter = 'blur(12px)';
      el.style.webkitBackdropFilter = 'blur(12px)';
    } else if (glassVal === 'ultra') {
      el.style.backdropFilter = 'blur(24px)';
      el.style.webkitBackdropFilter = 'blur(24px)';
    }

    // Video Banner Mode
    if (videoEnabled && videoUrlVal) {
      let videoContainer = el.querySelector('.visual-video-container');
      if (!videoContainer) {
        videoContainer = document.createElement('div');
        videoContainer.className = 'visual-video-container absolute inset-0 overflow-hidden pointer-events-none -z-1 rounded-inherit';
        el.prepend(videoContainer);
      }
      if (videoUrlVal.includes('youtube') || videoUrlVal.includes('youtu.be')) {
        const embedId = videoUrlVal.includes('embed') ? videoUrlVal : `https://www.youtube.com/embed/${videoUrlVal.split('v=')[1]?.split('&')[0] || videoUrlVal.split('/').pop()}?autoplay=1&mute=1&loop=1&controls=0`;
        videoContainer.innerHTML = `<iframe class="w-full h-full object-cover scale-125" src="${embedId}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
      } else {
        videoContainer.innerHTML = `<video class="w-full h-full object-cover" src="${videoUrlVal}" autoplay loop muted playsinline></video>`;
      }
    }

    // Footer Sub-Components
    if (footerStoryVal) {
      const fs = document.getElementById('preview-footer-brand-story');
      if (fs) fs.innerText = footerStoryVal;
    }
    if (footerGstinVal) {
      const fg = document.getElementById('preview-footer-gstin');
      if (fg) fg.innerText = footerGstinVal;
    }
    if (footerContactVal) {
      const fc = document.getElementById('preview-footer-contact-info');
      if (fc) fc.innerText = footerContactVal;
    }
    if (footerCopyrightVal) {
      const fc = document.getElementById('preview-footer-copyright');
      if (fc) fc.innerText = footerCopyrightVal;
    }

    // Advanced product updates
    const prodPriceVal = document.getElementById('inspect-prod-price')?.value;
    const prodMrpVal = document.getElementById('inspect-prod-mrp')?.value;
    const prodDiscVal = document.getElementById('inspect-prod-discount-tag')?.value;
    const prodRatingVal = document.getElementById('inspect-prod-rating')?.value;

    if (prodPriceVal) {
      const priceEl = el.querySelector('.text-sm.font-black, .font-black');
      if (priceEl) priceEl.innerText = `₹${prodPriceVal}`;
    }
    if (prodMrpVal) {
      const mrpEl = el.querySelector('s');
      if (mrpEl) mrpEl.innerText = `₹${prodMrpVal}`;
    }
    if (prodDiscVal) {
      const discEl = el.querySelector('span.font-mono');
      if (discEl) discEl.innerText = prodDiscVal;
    }
    if (prodRatingVal) {
      const ratingEl = el.querySelector('.text-amber-400');
      if (ratingEl) ratingEl.innerText = prodRatingVal;
    }

    // 2. Silent Real-Time Background Synchronization
    const storeId = window.getActiveStoreId();
    const elementId = el.id || `el_${Date.now()}`;
    const componentType = el.getAttribute('data-component-type') || 'generic';

    const updates = {
      title: titleVal,
      description: descVal,
      badge: badgeVal,
      cta1: cta1Val,
      cta2: cta2Val,
      imageUrl: imgUrlVal,
      fgColor: fgColorVal,
      bgColor: bgColorVal,
      fontSize: fontSizeVal,
      icon: iconVal,
      shape: shapeVal,
      align: alignVal,
      bannerHeight: bannerHeightVal,
      glass: glassVal,
      videoUrl: videoUrlVal,
      videoEnabled: !!videoEnabled,
      footerStory: footerStoryVal,
      footerGstin: footerGstinVal,
      footerContact: footerContactVal,
      footerCopyright: footerCopyrightVal,
      price: prodPriceVal,
      mrp: prodMrpVal,
      discountTag: prodDiscVal,
      rating: prodRatingVal
    };

    fetch(`/api/seller/${storeId}/theme-customizer/element-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ elementId, componentType, updates })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.generatedFiles) {
          window.dispatchEvent(new CustomEvent('theme-code-synced', { detail: data }));
        }
      })
      .catch(err => console.warn('[VisualEditor] Background sync warning:', err));

    // Trigger Cross-Tab and Storefront Real-Time Event
    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
      window.dispatchEvent(new CustomEvent('customizer-element-updated', { detail: { elementId, updates } }));
    } catch (e) {}

    window.closeVisualInspectorModal();

    if (window.sellerShowToast) {
      window.sellerShowToast(`✓ Component "${el.getAttribute('data-component-name') || 'Element'}" updated & saved in realtime!`, 'check_circle');
    }
  };

  window.deleteActiveInspectedElement = function () {
    const el = window.activeInspectedElement;
    if (!el) {
      window.closeVisualInspectorModal();
      return;
    }

    const elementId = el.id || `el_${Date.now()}`;
    const name = el.getAttribute('data-component-name') || 'Element';

    el.classList.add('hidden');

    const storeId = window.getActiveStoreId();
    fetch(`/api/seller/${storeId}/theme-customizer/element/${elementId}`, {
      method: 'DELETE'
    }).catch(() => {});

    window.closeVisualInspectorModal();

    if (window.sellerShowToast) {
      window.sellerShowToast(`Component "${name}" hidden from storefront`, 'delete');
    }
  };

  window.addNewCategoryToStrip = function () {
    const title = document.getElementById('inspect-cat-title')?.value || 'New Artisan Craft';
    const skus = document.getElementById('inspect-cat-skus')?.value || '10 SKUs';

    const grid = document.querySelector('#preview-section-sec_categories .grid');
    if (grid) {
      const card = document.createElement('div');
      card.className = 'p-3 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-center hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all cursor-pointer animate-in zoom-in duration-200';
      card.setAttribute('data-editable', 'true');
      card.setAttribute('data-component-type', 'category_pill');
      card.setAttribute('data-component-name', title);
      card.setAttribute('data-component-icon', 'label');
      card.innerHTML = `
        <div class="text-2xl mb-1">🎁</div>
        <div class="text-xs font-bold text-slate-900 dark:text-white">${title}</div>
        <div class="text-[10px] text-slate-400 font-mono">${skus}</div>
      `;
      grid.appendChild(card);
      annotatePageComponents();
    }

    if (window.sellerShowToast) {
      window.sellerShowToast(`Added category "${title}" to category strip ✓`, 'category');
    }
  };

  // =========================================================================
  // 9. DUAL-TIER THEME CUSTOMIZER SIDE MENU BAR & COMPONENT INSPECTOR
  // =========================================================================

  const SECTION_GROUPS_CATALOG = {
    promotional: {
      label: 'A. Promotional & Hero Sections',
      icon: 'campaign',
      sections: [
        {
          id: 'slideshow',
          name: 'Slideshow',
          file: 'sections/slideshow.liquid',
          icon: 'view_carousel',
          desc: 'Multi-slide banner with auto-rotate & pagination',
          properties: [
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'full_width', label: 'Full width' }, { value: 'grid', label: 'Grid' }], default: 'full_width' },
            { id: 'slide_height', label: 'Slide height', type: 'select', options: [{ value: 'adapt', label: 'Adapt to first image' }, { value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'pagination_style', label: 'Pagination style', type: 'select', options: [{ value: 'dots', label: 'Dots' }, { value: 'counter', label: 'Counter' }, { value: 'numbers', label: 'Numbers' }], default: 'dots' },
            { id: 'auto_rotate', label: 'Auto-rotate slides', type: 'checkbox', default: true },
            { id: 'change_slides_speed', label: 'Change slides speed (seconds)', type: 'range', min: 3, max: 10, step: 1, unit: 's', default: 5 },
            { id: 'accessibility_info', label: 'Accessibility info', type: 'text', default: 'Slideshow about artisan crafts' }
          ],
          acceptedBlocks: [
            { type: 'slide', name: 'Slide', blockFile: 'blocks/slide.liquid', fields: ['heading', 'subheading', 'button_label', 'button_link', 'image'] }
          ]
        },
        {
          id: 'image-banner',
          name: 'Image Banner / Hero',
          file: 'sections/image-banner.liquid',
          icon: 'panorama',
          desc: 'Hero banner with 9-point grid alignment and countdown',
          properties: [
            { id: 'image_1', label: 'Image 1', type: 'image_picker', default: 'https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=1600&q=80' },
            { id: 'image_2', label: 'Image 2', type: 'image_picker', default: '' },
            { id: 'image_overlay_opacity', label: 'Image overlay opacity (%)', type: 'range', min: 0, max: 100, step: 5, unit: '%', default: 30 },
            { id: 'banner_height', label: 'Banner height', type: 'select', options: [{ value: 'adapt', label: 'Adapt' }, { value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'desktop_content_position', label: 'Desktop content position (9-point grid)', type: 'grid9', default: 'middle-left' },
            { id: 'show_text_box', label: 'Show text box container', type: 'checkbox', default: true },
            { id: 'mobile_content_alignment', label: 'Mobile content alignment', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }], default: 'center' },
            { id: 'stack_images_on_mobile', label: 'Stack images on mobile', type: 'checkbox', default: true }
          ],
          acceptedBlocks: [
            { type: 'heading', name: 'Heading', fields: ['heading'] },
            { type: 'text', name: 'Text', fields: ['text'] },
            { type: 'button', name: 'Button', fields: ['button_label', 'button_link'] },
            { type: 'countdown_timer', name: 'Countdown timer', fields: ['end_time'] }
          ]
        },
        {
          id: 'marquee',
          name: 'Scrolling Text / Marquee',
          file: 'sections/marquee.liquid',
          icon: 'animation',
          desc: 'Dynamic ticker ribbon with pause on hover',
          properties: [
            { id: 'direction', label: 'Scroll Direction', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], default: 'left' },
            { id: 'speed', label: 'Scroll speed (1–10)', type: 'range', min: 1, max: 10, step: 1, default: 5 },
            { id: 'pause_on_hover', label: 'Pause on hover', type: 'checkbox', default: true },
            { id: 'item_gap', label: 'Item gap (px)', type: 'range', min: 10, max: 100, step: 5, unit: 'px', default: 32 },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'accent-1', label: 'Festive Gold' }, { value: 'accent-2', label: 'Emerald Green' }, { value: 'background-1', label: 'Dark Charcoal' }, { value: 'inverse', label: 'High Contrast' }], default: 'accent-1' }
          ],
          acceptedBlocks: [
            { type: 'text', name: 'Text', fields: ['text'] },
            { type: 'icon', name: 'Icon', fields: ['icon'] },
            { type: 'image', name: 'Image', fields: ['image'] },
            { type: 'button', name: 'Button', fields: ['label', 'link'] }
          ]
        },
        {
          id: 'countdown',
          name: 'Countdown Timer Banner',
          file: 'sections/countdown.liquid',
          icon: 'schedule',
          desc: 'Urgent flash festive discount countdown',
          properties: [
            { id: 'target_date', label: 'Target date (YYYY-MM-DD HH:MM)', type: 'text', default: '2026-11-15 23:59' },
            { id: 'end_behavior', label: 'End behavior', type: 'select', options: [{ value: 'hide', label: 'Hide section' }, { value: 'message', label: 'Show message' }], default: 'message' },
            { id: 'expired_message', label: 'Expired message', type: 'richtext', default: 'This festive offer has concluded.' },
            { id: 'background_image', label: 'Background image', type: 'image_picker', default: '' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'amber', label: 'Festive Gold' }, { value: 'emerald', label: 'Royal Green' }, { value: 'dark', label: 'Midnight Obsidian' }], default: 'amber' }
          ],
          acceptedBlocks: []
        }
      ]
    },
    products: {
      label: 'B. Products & Collections Sections',
      icon: 'inventory_2',
      sections: [
        {
          id: 'featured-collection',
          name: 'Featured Collection',
          file: 'sections/featured-collection.liquid',
          icon: 'grid_view',
          desc: 'Product cards grid or carousel with gaps',
          properties: [
            { id: 'collection', label: 'Collection', type: 'select', options: [{ value: 'all', label: 'All Crafts (142)' }, { value: 'brass', label: 'Brass Diyas (28)' }, { value: 'silk', label: 'Banarasi Silk (45)' }], default: 'all' },
            { id: 'products_to_show', label: 'Products to show', type: 'range', min: 2, max: 24, step: 1, default: 8 },
            { id: 'columns_desktop', label: 'Columns on desktop (1–6)', type: 'range', min: 1, max: 6, step: 1, default: 4 },
            { id: 'columns_mobile', label: 'Columns on mobile', type: 'select', options: [{ value: '1', label: '1 column' }, { value: '2', label: '2 columns' }], default: '2' },
            { id: 'layout_type', label: 'Layout type', type: 'select', options: [{ value: 'grid', label: 'Grid' }, { value: 'carousel', label: 'Carousel' }], default: 'grid' },
            { id: 'carousel_on_mobile', label: 'Enable carousel on mobile', type: 'checkbox', default: true },
            { id: 'show_view_all', label: 'Show View all button', type: 'checkbox', default: true },
            { id: 'view_all_style', label: 'View all style', type: 'select', options: [{ value: 'link', label: 'Link' }, { value: 'outline', label: 'Outline' }, { value: 'solid', label: 'Solid' }], default: 'solid' },
            { id: 'horizontal_gap', label: 'Horizontal gap (px)', type: 'range', min: 8, max: 48, step: 4, unit: 'px', default: 16 },
            { id: 'vertical_gap', label: 'Vertical gap (px)', type: 'range', min: 8, max: 48, step: 4, unit: 'px', default: 24 }
          ],
          acceptedBlocks: [
            { type: 'collection_title', name: 'Collection title', fields: ['title'] },
            { type: 'product_card', name: 'Product card (static)', fields: ['badge', 'custom_tag'] }
          ]
        },
        {
          id: 'collection-list',
          name: 'Collection List',
          file: 'sections/collection-list.liquid',
          icon: 'collections',
          desc: 'Curated category cards with image ratios',
          properties: [
            { id: 'columns_desktop', label: 'Columns on desktop (1–5)', type: 'range', min: 1, max: 5, step: 1, default: 4 },
            { id: 'columns_mobile', label: 'Columns on mobile', type: 'select', options: [{ value: '1', label: '1 column' }, { value: '2', label: '2 columns' }], default: '2' },
            { id: 'swipe_on_mobile', label: 'Swipe on mobile', type: 'checkbox', default: true },
            { id: 'image_ratio', label: 'Image ratio', type: 'select', options: [{ value: 'adapt', label: 'Adapt' }, { value: 'portrait', label: 'Portrait' }, { value: 'square', label: 'Square' }], default: 'square' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'dark', label: 'Dark' }], default: 'default' }
          ],
          acceptedBlocks: [
            { type: 'collection_card', name: 'Collection card', blockFile: 'blocks/collection-card.liquid', fields: ['title', 'image', 'item_count'] }
          ]
        },
        {
          id: 'featured-product',
          name: 'Featured Product',
          file: 'sections/featured-product.liquid',
          icon: 'shopping_bag',
          desc: 'Single product spotlight with gallery and sticky info',
          properties: [
            { id: 'product', label: 'Product', type: 'select', options: [{ value: 'prod_diya_01', label: 'Royal Peacock Brass Diya' }, { value: 'prod_saree_02', label: 'Kashi Pure Katan Saree' }], default: 'prod_diya_01' },
            { id: 'media_size', label: 'Media size', type: 'select', options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'media_position', label: 'Media position', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], default: 'left' },
            { id: 'gallery_layout', label: 'Gallery layout', type: 'select', options: [{ value: 'stacked', label: 'Stacked' }, { value: 'thumbnail', label: 'Thumbnail' }, { value: 'thumbnail_slider', label: 'Thumbnail slider' }], default: 'thumbnail' },
            { id: 'enable_sticky_info', label: 'Enable sticky info', type: 'checkbox', default: true },
            { id: 'enable_video_looping', label: 'Enable video looping', type: 'checkbox', default: true }
          ],
          acceptedBlocks: [
            { type: 'title', name: 'Title', fields: ['text'] },
            { type: 'price', name: 'Price', fields: ['show_compare_at'] },
            { type: 'variant_picker', name: 'Variant picker', fields: ['style'] },
            { type: 'buy_buttons', name: 'Buy buttons', fields: ['show_dynamic_checkout'] },
            { type: 'description', name: 'Description', fields: ['truncate'] },
            { type: 'sku', name: 'SKU', fields: ['show_label'] },
            { type: 'inventory', name: 'Product inventory', fields: ['show_count'] },
            { type: 'share', name: 'Share', fields: ['networks'] },
            { type: 'custom_liquid', name: 'Custom Liquid', fields: ['code'] },
            { type: '@app', name: '@app Block', fields: ['app_id'] }
          ]
        },
        {
          id: 'shop-the-look',
          name: 'Shop the Look / Hotspots',
          file: 'sections/shop-the-look.liquid',
          icon: 'adjust',
          desc: 'Interactive lifestyle photo with clickable hotspot pins',
          properties: [
            { id: 'main_image', label: 'Main Look Image', type: 'image_picker', default: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80' },
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'image_left', label: 'Image left' }, { value: 'image_right', label: 'Image right' }], default: 'image_left' }
          ],
          acceptedBlocks: [
            { type: 'product_hotspot', name: 'Product hotspot', blockFile: 'blocks/product-hotspot.liquid', fields: ['product_title', 'price', 'horizontal_position', 'vertical_position'] }
          ]
        }
      ]
    },
    storytelling: {
      label: 'C. Storytelling, Media & Content Sections',
      icon: 'auto_stories',
      sections: [
        {
          id: 'image-with-text',
          name: 'Image with Text',
          file: 'sections/image-with-text.liquid',
          icon: 'chrome_reader_mode',
          desc: 'Editorial story pairing image with narrative',
          properties: [
            { id: 'image', label: 'Image', type: 'image_picker', default: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80' },
            { id: 'height', label: 'Height', type: 'select', options: [{ value: 'adapt', label: 'Adapt' }, { value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'desktop_image_width', label: 'Desktop image width', type: 'select', options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'image_first', label: 'Image first' }, { value: 'text_first', label: 'Text first' }], default: 'image_first' },
            { id: 'content_layout', label: 'Content layout', type: 'select', options: [{ value: 'no_overlap', label: 'No overlap' }, { value: 'overlap', label: 'Overlap' }], default: 'no_overlap' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'accent', label: 'Accent' }], default: 'default' }
          ],
          acceptedBlocks: [
            { type: 'heading', name: 'Heading', fields: ['heading'] },
            { type: 'caption', name: 'Caption', fields: ['caption'] },
            { type: 'text', name: 'Text', fields: ['text'] },
            { type: 'button', name: 'Button', fields: ['button_label', 'button_link'] }
          ]
        },
        {
          id: 'multicolumn',
          name: 'Multicolumn',
          file: 'sections/multicolumn.liquid',
          icon: 'view_column',
          desc: 'Multi-column feature cards with circle/square media',
          properties: [
            { id: 'columns_desktop', label: 'Columns on desktop (1–6)', type: 'range', min: 1, max: 6, step: 1, default: 3 },
            { id: 'column_alignment', label: 'Column alignment', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }], default: 'left' },
            { id: 'image_width', label: 'Image width', type: 'select', options: [{ value: 'third', label: 'Third' }, { value: 'half', label: 'Half' }, { value: 'full', label: 'Full' }], default: 'full' },
            { id: 'image_ratio', label: 'Image ratio', type: 'select', options: [{ value: 'adapt', label: 'Adapt' }, { value: 'portrait', label: 'Portrait' }, { value: 'square', label: 'Square' }, { value: 'circle', label: 'Circle' }], default: 'square' },
            { id: 'button_label', label: 'Button label', type: 'text', default: 'Learn More' },
            { id: 'button_link', label: 'Button link', type: 'text', default: '#' },
            { id: 'swipe_on_mobile', label: 'Swipe on mobile', type: 'checkbox', default: true }
          ],
          acceptedBlocks: [
            { type: 'column', name: 'Column', fields: ['title', 'text', 'image', 'link_label', 'link'] }
          ]
        },
        {
          id: 'multirow',
          name: 'Multirow',
          file: 'sections/multirow.liquid',
          icon: 'table_rows',
          desc: 'Alternating zig-zag rows of craft storytelling',
          properties: [
            { id: 'image_height', label: 'Image height', type: 'select', options: [{ value: 'adapt', label: 'Adapt' }, { value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'desktop_image_width', label: 'Desktop image width', type: 'select', options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'image_layout', label: 'Image layout', type: 'select', options: [{ value: 'alternate-left', label: 'Alternate from left' }, { value: 'alternate-right', label: 'Alternate from right' }, { value: 'aligned-left', label: 'Aligned left' }, { value: 'aligned-right', label: 'Aligned right' }], default: 'alternate-left' }
          ],
          acceptedBlocks: [
            { type: 'row', name: 'Row', fields: ['caption', 'heading', 'text', 'image', 'button_label', 'button_link'] }
          ]
        },
        {
          id: 'collage',
          name: 'Collage / Bento Grid',
          file: 'sections/collage.liquid',
          icon: 'dashboard',
          desc: 'Modern Bento-grid composition blending products & videos',
          properties: [
            { id: 'desktop_layout', label: 'Desktop layout', type: 'select', options: [{ value: 'left_large', label: 'Left large block' }, { value: 'right_large', label: 'Right large block' }], default: 'left_large' },
            { id: 'mobile_layout', label: 'Mobile layout', type: 'select', options: [{ value: 'collage', label: 'Collage' }, { value: 'column', label: 'Column' }], default: 'collage' },
            { id: 'card_styles', label: 'Card styles', type: 'select', options: [{ value: 'none', label: 'None' }, { value: 'product_card', label: 'Product card' }], default: 'none' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'dark', label: 'Dark' }], default: 'default' }
          ],
          acceptedBlocks: [
            { type: 'image', name: 'Image Block', fields: ['image'] },
            { type: 'product', name: 'Product Block', fields: ['product'] },
            { type: 'collection', name: 'Collection Block', fields: ['collection'] },
            { type: 'video', name: 'Video Block', fields: ['video_url'] }
          ]
        },
        {
          id: 'video',
          name: 'Video',
          file: 'sections/video.liquid',
          icon: 'play_circle',
          desc: 'Local disk or YouTube/Vimeo video showcase',
          properties: [
            { id: 'video', label: 'Video (Local Disk / Hosted)', type: 'video_picker', default: '' },
            { id: 'video_url', label: 'Video URL (YouTube/Vimeo)', type: 'text', default: '' },
            { id: 'cover_image', label: 'Cover Image', type: 'image_picker', default: '' },
            { id: 'enable_video_looping', label: 'Enable video looping', type: 'checkbox', default: true },
            { id: 'autoplay', label: 'Autoplay (muted)', type: 'checkbox', default: true },
            { id: 'full_width', label: 'Full width', type: 'checkbox', default: false },
            { id: 'description', label: 'Description (Alt text)', type: 'text', default: 'Crafting brassware in Jaipur' }
          ],
          acceptedBlocks: []
        },
        {
          id: 'rich-text',
          name: 'Rich Text',
          file: 'sections/rich-text.liquid',
          icon: 'format_align_center',
          desc: 'Editorial manifesto and typography announcement',
          properties: [
            { id: 'desktop_content_position', label: 'Desktop content position', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }], default: 'center' },
            { id: 'content_alignment', label: 'Content alignment', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }], default: 'center' },
            { id: 'full_width', label: 'Full width', type: 'checkbox', default: false },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'subtle', label: 'Subtle Surface' }], default: 'default' }
          ],
          acceptedBlocks: [
            { type: 'heading', name: 'Heading', fields: ['heading'] },
            { type: 'caption', name: 'Caption', fields: ['caption'] },
            { type: 'text', name: 'Text', fields: ['text'] },
            { type: 'button', name: 'Button', fields: ['button_label', 'button_link'] }
          ]
        }
      ]
    },
    trust: {
      label: 'D. Trust, Social Proof & Conversion Sections',
      icon: 'verified',
      sections: [
        {
          id: 'testimonials',
          name: 'Testimonials / Reviews',
          file: 'sections/testimonials.liquid',
          icon: 'reviews',
          desc: 'Verified buyer quotes and star reviews',
          properties: [
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'grid', label: 'Grid' }, { value: 'carousel', label: 'Carousel' }], default: 'grid' },
            { id: 'columns_desktop', label: 'Columns on desktop (1–4)', type: 'range', min: 1, max: 4, step: 1, default: 3 },
            { id: 'show_stars', label: 'Show star ratings', type: 'checkbox', default: true },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'accent', label: 'Subtle Gold' }], default: 'default' }
          ],
          acceptedBlocks: [
            { type: 'testimonial', name: 'Testimonial', fields: ['rating', 'quote', 'author_name', 'author_avatar', 'product_reference'] }
          ]
        },
        {
          id: 'logo-list',
          name: 'Logo List / Press Bar',
          file: 'sections/logo-list.liquid',
          icon: 'verified_user',
          desc: 'Certifications, GI registries, and press logos',
          properties: [
            { id: 'heading', label: 'Heading', type: 'text', default: 'Honored & Featured In' },
            { id: 'logo_width', label: 'Logo width (px)', type: 'range', min: 80, max: 240, step: 10, unit: 'px', default: 120 },
            { id: 'grayscale_logos', label: 'Grayscale logos', type: 'checkbox', default: true },
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'grid', label: 'Grid' }, { value: 'marquee', label: 'Marquee' }], default: 'grid' }
          ],
          acceptedBlocks: [
            { type: 'logo', name: 'Logo', fields: ['label', 'image', 'link'] }
          ]
        },
        {
          id: 'collapsible-content',
          name: 'Collapsible Content / FAQ',
          file: 'sections/collapsible-content.liquid',
          icon: 'help_outline',
          desc: 'Accordion disclosure rows with optional side media',
          properties: [
            { id: 'caption', label: 'Caption', type: 'text', default: 'FREQUENTLY ASKED QUESTIONS' },
            { id: 'heading', label: 'Heading', type: 'text', default: 'Everything You Need to Know' },
            { id: 'layout', label: 'Layout', type: 'select', options: [{ value: 'none', label: 'None' }, { value: 'row', label: 'Row' }, { value: 'section', label: 'Section' }], default: 'none' },
            { id: 'open_first_collapsible_row', label: 'Open first collapsible row', type: 'checkbox', default: true },
            { id: 'image', label: 'Optional side image', type: 'image_picker', default: '' },
            { id: 'desktop_layout', label: 'Desktop layout', type: 'select', options: [{ value: 'image_first', label: 'Image first' }, { value: 'image_second', label: 'Image second' }], default: 'image_second' }
          ],
          acceptedBlocks: [
            { type: 'collapsible_row', name: 'Accordion / Collapsible row', fields: ['heading', 'icon', 'row_content'] }
          ]
        }
      ]
    },
    utility: {
      label: 'E. Forms, Blog & Utility Sections',
      icon: 'dynamic_feed',
      sections: [
        {
          id: 'newsletter',
          name: 'Email Signup / Newsletter',
          file: 'sections/newsletter.liquid',
          icon: 'mail',
          desc: 'Customer email acquisition banner',
          properties: [
            { id: 'full_width', label: 'Full width', type: 'checkbox', default: true },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'emerald', label: 'Emerald' }, { value: 'dark', label: 'Dark' }], default: 'emerald' },
            { id: 'padding_top', label: 'Top padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 40 },
            { id: 'padding_bottom', label: 'Bottom padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 40 }
          ],
          acceptedBlocks: [
            { type: 'heading', name: 'Heading', fields: ['heading'] },
            { type: 'subheading', name: 'Subheading', fields: ['subheading'] },
            { type: 'email_form', name: 'Email form', blockFile: 'blocks/email-signup.liquid', fields: [] }
          ]
        },
        {
          id: 'contact-form',
          name: 'Contact Form',
          file: 'sections/contact-form.liquid',
          icon: 'contact_mail',
          desc: 'Artisan guild inquiry consultation form',
          properties: [
            { id: 'heading', label: 'Heading', type: 'text', default: 'Direct Artisan Guild Consultation' },
            { id: 'heading_size', label: 'Heading size', type: 'select', options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'card', label: 'Card Surface' }], default: 'card' },
            { id: 'padding_top', label: 'Top padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 32 },
            { id: 'padding_bottom', label: 'Bottom padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 32 }
          ],
          acceptedBlocks: []
        },
        {
          id: 'featured-blog',
          name: 'Blog Posts',
          file: 'sections/featured-blog.liquid',
          icon: 'article',
          desc: 'Curated craft heritage journal stories',
          properties: [
            { id: 'blog', label: 'Blog', type: 'select', options: [{ value: 'news', label: 'Artisan Heritage News' }, { value: 'workshop', label: 'Workshop Journals' }], default: 'news' },
            { id: 'post_limit', label: 'Post limit (2–4)', type: 'range', min: 2, max: 4, step: 1, default: 3 },
            { id: 'columns_desktop', label: 'Columns on desktop (1–4)', type: 'range', min: 1, max: 4, step: 1, default: 3 },
            { id: 'show_image', label: 'Show image', type: 'checkbox', default: true },
            { id: 'show_date', label: 'Show date', type: 'checkbox', default: true },
            { id: 'show_author', label: 'Show author', type: 'checkbox', default: true },
            { id: 'show_view_all', label: 'Show View all button', type: 'checkbox', default: true }
          ],
          acceptedBlocks: []
        },
        {
          id: 'page',
          name: 'Page Content',
          file: 'sections/page.liquid',
          icon: 'description',
          desc: 'Embed content from any Shopify/Store page',
          properties: [
            { id: 'page', label: 'Page', type: 'select', options: [{ value: 'about-us', label: 'About Us' }, { value: 'shipping-policy', label: 'Shipping Policy' }, { value: 'faq', label: 'FAQ' }], default: 'about-us' },
            { id: 'heading_size', label: 'Heading size', type: 'select', options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], default: 'medium' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'subtle', label: 'Subtle' }], default: 'default' }
          ],
          acceptedBlocks: []
        },
        {
          id: 'custom-liquid',
          name: 'Custom Liquid',
          file: 'sections/custom-liquid.liquid',
          icon: 'code',
          desc: 'Raw custom Liquid template code and custom scripts',
          properties: [
            { id: 'custom_liquid', label: 'Custom Liquid Code', type: 'textarea', default: '<div class="p-4 rounded-xl bg-emerald-500/10 text-emerald-600 font-mono text-xs">Sovereign Liquid Node Active</div>' },
            { id: 'color_scheme', label: 'Color scheme', type: 'select', options: [{ value: 'default', label: 'Default' }, { value: 'inverse', label: 'Inverse' }], default: 'default' },
            { id: 'padding_top', label: 'Top padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 20 },
            { id: 'padding_bottom', label: 'Bottom padding (px)', type: 'range', min: 0, max: 100, step: 4, unit: 'px', default: 20 }
          ],
          acceptedBlocks: []
        },
        {
          id: 'apps',
          name: 'Apps Wrapper',
          file: 'sections/apps.liquid',
          icon: 'extension',
          desc: 'Container block for app integrations and AI agents',
          properties: [
            { id: 'include_margins', label: 'Include section margins', type: 'checkbox', default: true }
          ],
          acceptedBlocks: [
            { type: '@app', name: '@app Block', fields: ['app_id'] }
          ]
        }
      ]
    }
  };

  // State
  window.activeCustomizerSectionId = null;
  window.customizerSectionSettingsCache = {};

  function mountVisualCustomizerSidebar() {
    if (!document.body || document.getElementById('theme-visual-customizer-sidebar')) return;

    // 1. Backdrop Overlay (Hidden on desktop to guarantee crystal-clear canvas visibility)
    const backdrop = document.createElement('div');
    backdrop.id = 'visual-customizer-backdrop';
    backdrop.onclick = () => {
      if (window.innerWidth < 1024) {
        window.closeVisualCustomizerSidebar();
      }
    };
    // On desktop, completely hidden (lg:hidden) with 0 blur, keeping canvas 100% sharp and point-and-clickable
    backdrop.className = 'fixed inset-0 bg-slate-950/40 z-[119000] opacity-0 pointer-events-none transition-all duration-300 lg:hidden';
    document.body.appendChild(backdrop);

    // 2. Parent Level Customizer Side Menu Bar
    const parentSidebar = document.createElement('div');
    parentSidebar.id = 'theme-visual-customizer-sidebar';
    parentSidebar.className = 'fixed top-0 bottom-0 left-0 w-[380px] sm:w-[420px] max-w-[92vw] z-[120000] bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/10 shadow-2xl flex flex-col -translate-x-full transition-transform duration-300 ease-in-out select-none';
    parentSidebar.innerHTML = `
      <!-- Sidebar Header -->
      <div class="px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
        <div>
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white font-display">Theme Customizer</h3>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30 uppercase">LIVE</span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Click any section to inspect &amp; edit style</p>
        </div>

        <div class="flex items-center gap-2">
          <button onclick="window.saveAllCustomizerChanges()" title="Sync &amp; Save all" class="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm">
            <span class="material-symbols-outlined text-sm">cloud_done</span>
            <span>Sync</span>
          </button>
          <button onclick="window.closeVisualCustomizerSidebar()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:hover:text-white text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer transition-all">✕</button>
        </div>
      </div>

      <!-- Master Page & Template Selector Dropdown -->
      <div class="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-slate-950/50 flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-1.5 min-w-0 flex-1">
          <span class="material-symbols-outlined text-sm text-emerald-500">web</span>
          <span class="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase shrink-0">Page:</span>
          <select id="customizer-page-selector" onchange="window.switchCustomizerPage(this.value)" class="flex-1 px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white truncate">
            <option value="index" selected>Home Page (index.json)</option>
            <option value="page.contact">Contact Us (page.contact.json)</option>
            <option value="page.about">About Us (page.about.json)</option>
            <option value="collection">Product Catalog (collection.json)</option>
            <option value="__add_new_page__">+ Add Custom Page...</option>
          </select>
        </div>
        <button type="button" onclick="window.promptAddNewPage()" title="Add Custom Page" class="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-[10px] font-bold border border-emerald-500/30 transition-all cursor-pointer shrink-0">
          + Page
        </button>
      </div>

      <!-- Master Shopify 2-Tab Navigation (Sections | Theme Settings) -->
      <div class="flex border-b border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-slate-950/40 text-xs font-bold shrink-0">
        <button id="customizer-tab-sections-btn" onclick="window.switchCustomizerTab('sections')" class="flex-1 py-2.5 text-center border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-display flex items-center justify-center gap-1.5 cursor-pointer transition-all">
          <span class="material-symbols-outlined text-sm">layers</span>
          <span>Sections</span>
        </button>
        <button id="customizer-tab-settings-btn" onclick="window.switchCustomizerTab('settings')" class="flex-1 py-2.5 text-center border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all">
          <span class="material-symbols-outlined text-sm">tune</span>
          <span>Theme settings</span>
        </button>
      </div>

      <!-- Container A: Sections Layers Tree -->
      <div id="sidebar-sections-container" class="flex-1 flex flex-col min-h-0 overflow-hidden">
        <!-- Quick Search Bar -->
        <div class="p-3 border-b border-slate-200 dark:border-white/10 bg-slate-100/50 dark:bg-slate-950/30">
          <div class="relative">
            <span class="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">search</span>
            <input type="text" id="sidebar-sections-search" oninput="window.filterCustomizerSectionsTree(this.value)" placeholder="Search sections &amp; components..." class="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500">
          </div>
        </div>

        <!-- Scrollable Sections Tree -->
        <div id="sidebar-sections-tree" class="flex-1 overflow-y-auto p-3 space-y-4 text-xs font-sans">
          <!-- Rendered dynamically by window.renderCustomizerSectionsTree() -->
        </div>

        <!-- Bottom Action Bar -->
        <div class="p-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
          <button onclick="window.openAddSectionModal()" class="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer">
            <span class="material-symbols-outlined text-sm">add_circle</span>
            <span>+ Add Section</span>
          </button>
          <button onclick="window.openThemeCodeEditorModal()" class="py-2 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer font-mono">
            <span class="material-symbols-outlined text-sm">code</span>
            <span>&lt;/&gt; Code</span>
          </button>
        </div>
      </div>

      <!-- Container B: Global Theme Settings (Colors, Typography, Layout, CSS) -->
      <div id="sidebar-theme-settings-container" class="hidden flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        <!-- Rendered dynamically by window.renderCustomizerThemeSettings() -->
      </div>
    `;
    document.body.appendChild(parentSidebar);

    // 3. Secondary Overlapping Side Menu Bar (Component Inspector)
    const secondarySidebar = document.createElement('div');
    secondarySidebar.id = 'theme-component-inspector-sidebar';
    secondarySidebar.className = 'fixed top-0 bottom-0 left-0 w-[400px] sm:w-[440px] max-w-[94vw] z-[120500] bg-white/98 dark:bg-[#090d16]/98 backdrop-blur-2xl border-r border-slate-200 dark:border-white/10 shadow-2xl flex flex-col -translate-x-full transition-transform duration-300 ease-in-out select-none';
    secondarySidebar.innerHTML = `
      <!-- Secondary Header -->
      <div class="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between shrink-0">
        <button onclick="window.closeComponentInspectorSidebar()" id="sidebar-inspector-back-btn" class="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 transition-colors cursor-pointer py-1 px-2.5 rounded-lg hover:bg-emerald-500/10">
          <span class="material-symbols-outlined text-sm">arrow_back</span>
          <span>Sections</span>
        </button>

        <div class="text-center truncate px-2">
          <div id="sidebar-inspector-title" class="text-xs font-bold text-slate-900 dark:text-white truncate">Section Properties</div>
          <div id="sidebar-inspector-file" class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 truncate">sections/image-banner.liquid</div>
        </div>

        <div class="flex items-center gap-1">
          <button id="sidebar-inspector-eye-btn" onclick="window.toggleCurrentSectionVisibility()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer" title="Toggle visibility">
            <span class="material-symbols-outlined text-base">visibility</span>
          </button>
          <button onclick="window.closeComponentInspectorSidebar()" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer" title="Close inspector">✕</button>
        </div>
      </div>

      <!-- Secondary Body (Inspector & Form Controls) -->
      <div id="sidebar-inspector-body" class="flex-1 overflow-y-auto p-4 space-y-4 text-xs custom-scroll">
        <!-- Rendered dynamically by window.openComponentInspectorSidebar() -->
      </div>

      <!-- Secondary Bottom Action Bar (Save & Auto-Disappear with customizer keeping active) -->
      <div class="p-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/90 flex items-center gap-2 shrink-0">
        <button id="sidebar-inspector-save-btn" onclick="window.saveSectionSettingsFromSidebar(null, false, true)" class="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm font-bold">check_circle</span>
          <span>Save &amp; Apply ⚡</span>
        </button>
        <button type="button" onclick="window.closeComponentInspectorSidebar()" class="px-3 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer">
          Cancel
        </button>
      </div>
    `;
    document.body.appendChild(secondarySidebar);

    // 4. Add Section Modal Catalog
    mountAddSectionModal();
  }

  function mountAddSectionModal() {
    if (!document.body || document.getElementById('theme-add-section-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'theme-add-section-modal';
    modal.className = 'hidden fixed inset-0 z-[125000] flex items-center justify-center p-4 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200';
    modal.innerHTML = `
      <div class="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white dark:bg-[#0c101d] border-2 border-emerald-500/40 shadow-2xl text-slate-900 dark:text-white overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div>
            <h3 class="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500">add_circle</span>
              <span>Add Section to Storefront</span>
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">Choose from 23 production Shopify-standard Liquid sections (Groups A–E)</p>
          </div>
          <button onclick="window.closeAddSectionModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 text-slate-500 flex items-center justify-center cursor-pointer">✕</button>
        </div>

        <div class="p-4 border-b border-slate-200 dark:border-white/10 bg-slate-100/50 dark:bg-slate-950/30">
          <input type="text" id="add-section-search-input" oninput="window.filterAddSectionCatalog(this.value)" placeholder="Search 23 sections (e.g. slideshow, marquee, video, collage, testimonials)..." class="w-full px-4 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500">
        </div>

        <div id="add-section-catalog-grid" class="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          <!-- Rendered dynamically -->
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // =========================================================================
  // 10. CUSTOMIZER ACTIONS & SIDEBAR LIFECYCLE
  // =========================================================================

  window.openVisualCustomizerSidebar = function (initialSectionId) {
    mountVisualCustomizerSidebar();
    window.isVisualEditorActive = true;

    // Auto-hide floating toolbar while customizer drawer is open so it never obstructs the screen
    const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
    if (floatingToolbar) floatingToolbar.classList.add('hidden');

    // Ensure right-side storefront canvas remains 100% sharp, readable, and non-blurred
    const prevContent = document.getElementById('seller-parent-sidebar') || document.querySelector('aside') || document.querySelector('#seller-main-content');
    if (prevContent) {
      prevContent.style.filter = '';
      prevContent.style.opacity = '';
    }

    const backdrop = document.getElementById('visual-customizer-backdrop');
    const parentSidebar = document.getElementById('theme-visual-customizer-sidebar');

    if (backdrop) {
      backdrop.classList.remove('opacity-0');
      backdrop.classList.add('opacity-100');
      if (window.innerWidth < 1024) {
        backdrop.classList.remove('pointer-events-none');
        backdrop.classList.add('pointer-events-auto');
      } else {
        backdrop.classList.remove('pointer-events-auto');
        backdrop.classList.add('pointer-events-none');
      }
    }
    if (parentSidebar) {
      parentSidebar.classList.remove('-translate-x-full');
      parentSidebar.classList.add('translate-x-0');
    }

    window.renderCustomizerSectionsTree();

    const storeId = window.getActiveStoreId();
    fetch(`/api/seller/${storeId}/theme-customizer`)
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          if (data.activeThemeId) {
            window.activeThemeId = data.activeThemeId;
          }
          if (data.baseSettings) {
            window.customizerBaseSettings = Object.assign({}, window.customizerBaseSettings, data.baseSettings);
          }
          if (data.customSettings?.sectionSettings) {
            window.customizerSectionSettingsCache = Object.assign({}, window.customizerSectionSettingsCache, data.customSettings.sectionSettings);
          }
          if (data.customSettings?.elementOverrides) {
            window.elementOverrides = Object.assign({}, window.elementOverrides, data.customSettings.elementOverrides);
          }
          if (typeof window.renderCustomizerThemeSettings === 'function') {
            window.renderCustomizerThemeSettings();
          }
        }
      })
      .catch(() => {});

    if (initialSectionId) {
      window.openComponentInspectorSidebar(initialSectionId);
    }
  };

  window.closeVisualCustomizerSidebar = function () {
    window.isVisualEditorActive = false;
    if (_currentUniversalHoverEl) {
      _currentUniversalHoverEl.style.outline = '';
      _currentUniversalHoverEl.style.outlineOffset = '';
      _currentUniversalHoverEl.style.boxShadow = '';
      _currentUniversalHoverEl = null;
    }
    const hoverBadge = document.getElementById('visual-editor-hover-badge');
    if (hoverBadge) hoverBadge.classList.add('hidden');

    const backdrop = document.getElementById('visual-customizer-backdrop');
    const parentSidebar = document.getElementById('theme-visual-customizer-sidebar');
    const secondarySidebar = document.getElementById('theme-component-inspector-sidebar');

    if (parentSidebar) {
      parentSidebar.classList.remove('translate-x-0');
      parentSidebar.classList.add('-translate-x-full');
    }
    if (secondarySidebar) {
      secondarySidebar.classList.remove('translate-x-0');
      secondarySidebar.classList.add('-translate-x-full');
    }
    if (backdrop) {
      backdrop.classList.remove('opacity-100', 'pointer-events-auto');
      backdrop.classList.add('opacity-0', 'pointer-events-none');
    }

    // Reset blur on previous screen / parent sidebar
    const prevContent = document.getElementById('seller-parent-sidebar') || document.querySelector('aside') || document.querySelector('#seller-main-content');
    if (prevContent) {
      prevContent.style.filter = '';
      prevContent.style.opacity = '';
    }
  };

  // Keyboard shortcut: Escape key closes active customizer or secondary inspector sidebar
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      const secondarySidebar = document.getElementById('theme-component-inspector-sidebar');
      if (secondarySidebar && secondarySidebar.classList.contains('translate-x-0')) {
        window.closeComponentInspectorSidebar();
      } else {
        const parentSidebar = document.getElementById('theme-visual-customizer-sidebar');
        if (parentSidebar && parentSidebar.classList.contains('translate-x-0')) {
          window.closeVisualCustomizerSidebar();
        }
      }
    }
  });

  window.renderCustomizerSectionsTree = function () {
    const tree = document.getElementById('sidebar-sections-tree');
    if (!tree) return;

    let html = '';

    // Header Group
    html += `
      <div class="section-group-container space-y-1.5">
        <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
          <span class="material-symbols-outlined text-sm text-emerald-500">vertical_align_top</span>
          <span>Header Group</span>
        </div>
        <div onclick="window.openComponentInspectorSidebar('sec_announcement')" class="group flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 cursor-pointer transition-all">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-500 text-base">campaign</span>
            <div>
              <div class="font-bold text-slate-900 dark:text-white">Announcement Bar</div>
              <div class="text-[10px] text-slate-400 font-mono">sections/announcement-bar.liquid</div>
            </div>
          </div>
          <span class="material-symbols-outlined text-slate-400 group-hover:translate-x-1 transition-transform text-sm">chevron_right</span>
        </div>
        <div onclick="window.openComponentInspectorSidebar('sec_header')" class="group flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 cursor-pointer transition-all">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base">menu</span>
            <div>
              <div class="font-bold text-slate-900 dark:text-white">Store Header &amp; Navigation</div>
              <div class="text-[10px] text-slate-400 font-mono">sections/header.liquid</div>
            </div>
          </div>
          <span class="material-symbols-outlined text-slate-400 group-hover:translate-x-1 transition-transform text-sm">chevron_right</span>
        </div>
      </div>
    `;

    // Sections Groups A to E
    Object.entries(SECTION_GROUPS_CATALOG).forEach(([groupKey, group]) => {
      html += `
        <div class="section-group-container space-y-1.5 pt-2" data-group="${groupKey}">
          <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
            <span class="material-symbols-outlined text-sm text-indigo-500">${group.icon}</span>
            <span>${group.label}</span>
          </div>
          <div class="space-y-1">
            ${group.sections.map(sec => `
              <div onclick="window.openComponentInspectorSidebar('${sec.id}')" data-section-id="${sec.id}" class="group flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 cursor-pointer transition-all">
                <div class="flex items-center gap-2 truncate">
                  <span class="material-symbols-outlined text-slate-400 group-hover:text-slate-600 text-sm select-none cursor-grab" title="Drag to reorder">drag_indicator</span>
                  <span class="material-symbols-outlined text-slate-600 dark:text-slate-300 text-base">${sec.icon}</span>
                  <div class="truncate">
                    <div class="font-bold text-slate-900 dark:text-white truncate">${sec.name}</div>
                    <div class="text-[10px] text-slate-400 font-mono truncate">${sec.file}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="event.stopPropagation(); window.moveSectionOrder('${sec.id}', 'up')" title="Move Section Up" class="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-900 dark:hover:text-white text-[11px] leading-none cursor-pointer">▲</button>
                  <button type="button" onclick="event.stopPropagation(); window.moveSectionOrder('${sec.id}', 'down')" title="Move Section Down" class="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-900 dark:hover:text-white text-[11px] leading-none cursor-pointer">▼</button>
                  <button type="button" onclick="event.stopPropagation(); window.toggleSectionVisibility('${sec.id}')" id="tree-eye-${sec.id}" title="Toggle Visibility" class="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    <span class="material-symbols-outlined text-sm">visibility</span>
                  </button>
                  <span class="material-symbols-outlined text-slate-400 group-hover:translate-x-0.5 transition-transform text-sm">chevron_right</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    });

    // Footer Group
    html += `
      <div class="section-group-container space-y-1.5 pt-2">
        <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
          <span class="material-symbols-outlined text-sm text-emerald-500">vertical_align_bottom</span>
          <span>Footer Group</span>
        </div>
        <div onclick="window.openComponentInspectorSidebar('sec_footer')" class="group flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 cursor-pointer transition-all">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-slate-500 text-base">call_to_action</span>
            <div>
              <div class="font-bold text-slate-900 dark:text-white">Modern Luxury Footer</div>
              <div class="text-[10px] text-slate-400 font-mono">sections/footer.liquid</div>
            </div>
          </div>
          <span class="material-symbols-outlined text-slate-400 group-hover:translate-x-1 transition-transform text-sm">chevron_right</span>
        </div>
      </div>
    `;

    tree.innerHTML = html;
  };

  // Global State for Interactive Components
  window.currentCustomizerPage = 'index';
  window.headerNavMenuItems = [
    { label: 'Home', url: '/' },
    { label: 'Catalog', url: '/catalog' },
    { label: 'Festive Brass', url: '/catalog?cat=brass' },
    { label: 'Banarasi Silks', url: '/catalog?cat=silks' },
    { label: 'About Us', url: '/about' },
    { label: 'Contact', url: '/contact' }
  ];

  window.switchCustomizerPage = function (page) {
    if (page === '__add_new_page__') {
      window.promptAddNewPage();
      return;
    }
    window.currentCustomizerPage = page;
    const storeId = window.getActiveStoreId();

    if (window.sellerShowToast) {
      window.sellerShowToast(`Switching customizer template to "${page}"...`, 'sync');
    }

    fetch(`/api/seller/${storeId}/theme-template/compiled-page?page=${page}`)
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          window.renderCustomizerSectionsTree(data);
          if (window.sellerShowToast) {
            window.sellerShowToast(`✓ Active template: "${page}.json" (${Object.keys(data.template.sections).length} sections)`, 'done_all');
          }
        }
      })
      .catch(err => console.warn('[CustomizerPageSwitch error]:', err));
  };

  window.promptAddNewPage = function (customTitle = null, customSlug = null) {
    const title = customTitle || prompt('Enter New Storefront Page Title (e.g. "Artisan Heritage", "FAQ"):', 'Artisan Heritage');
    if (!title) return;
    const slug = customSlug || (customTitle ? customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') : prompt('Enter URL slug (e.g. "heritage", "faq"):', title.toLowerCase().replace(/[^a-z0-9]+/g, '-')));
    if (!slug) return;

    const storeId = window.getActiveStoreId();
    fetch(`/api/seller/${storeId}/theme-template/page/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, slug, templateType: slug.includes('contact') ? 'page.contact' : 'page' })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          const sel = document.getElementById('customizer-page-selector');
          if (sel) {
            const opt = document.createElement('option');
            opt.value = `page.${slug}`;
            opt.textContent = `${title} (page.${slug}.json)`;
            opt.selected = true;
            sel.insertBefore(opt, sel.lastElementChild);
          }
          window.switchCustomizerPage(`page.${slug}`);
          if (window.sellerShowToast) {
            window.sellerShowToast(`🎉 Created custom page "${title}" with template "page.${slug}.json"!`, 'celebration');
          }
        }
      })
      .catch(err => console.warn('[AddPage error]:', err));
  };

  window.addHeaderMenuItem = function (customLabel = null, customUrl = null) {
    const label = customLabel || prompt('Menu item link label:', 'New Link');
    if (!label) return;
    const url = customUrl || (customLabel ? '#' : prompt('Target URL or anchor (e.g. /catalog, #preview-showcase):', '#'));
    window.headerNavMenuItems.push({ label, url: url || '#' });
    window.refreshHeaderNavDOM();
    if (window.activeCustomizerSectionId === 'header') {
      window.openComponentInspectorSidebar('header', null, 'menu');
    }
  };

  window.removeHeaderMenuItem = function (idx) {
    window.headerNavMenuItems.splice(idx, 1);
    window.refreshHeaderNavDOM();
    if (window.activeCustomizerSectionId === 'header') {
      window.openComponentInspectorSidebar('header', null, 'menu');
    }
  };

  window.updateHeaderMenuItem = function (idx, field, val) {
    if (window.headerNavMenuItems[idx]) {
      window.headerNavMenuItems[idx][field] = val;
      window.refreshHeaderNavDOM();
    }
  };

  window.refreshHeaderNavDOM = function () {
    const nav = document.querySelector('#preview-section-sec_header nav');
    if (nav) {
      nav.innerHTML = window.headerNavMenuItems.map(item => `
        <a href="${item.url}" class="hover:text-emerald-500 transition-colors">${item.label}</a>
      `).join('');
    }
    // Auto-sync code
    window.saveSectionSettingsFromSidebar('header');
  };

  window.openComponentInspectorSidebar = function (sectionId, targetEl, subcomponent = null) {
    mountVisualCustomizerSidebar();

    // Auto-hide floating toolbar while component inspector is open so it never blocks the screen
    const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
    if (floatingToolbar) floatingToolbar.classList.add('hidden');

    // Map targetEl to sectionId if sectionId was not directly passed
    if (!sectionId && targetEl) {
      const sectionContainer = targetEl.closest('[id^="preview-section-"], [id^="section-"], [data-section-id]');
      if (sectionContainer) {
        sectionId = (sectionContainer.getAttribute('data-section-id') || sectionContainer.id).replace(/^preview-section-/, '').replace(/^section-/, '');
      } else {
        sectionId = targetEl.getAttribute('data-component-type') || 'generic';
      }
    }

    const cleanSecId = (sectionId || 'slideshow').replace(/^sec_/, '');
    window.activeCustomizerSectionId = cleanSecId;

    let isHeader = cleanSecId === 'header' || cleanSecId.includes('header');
    let isAnnouncement = cleanSecId === 'announcement' || cleanSecId.includes('announcement') || cleanSecId === 'header-announcements';
    let isFooter = cleanSecId === 'footer' || cleanSecId.includes('footer');
    let isContact = cleanSecId === 'contact' || cleanSecId.includes('contact') || cleanSecId === 'map_contact';
    let isHeroOrSlideshow = cleanSecId === 'hero' || cleanSecId === 'slideshow' || cleanSecId.includes('hero');
    let isCategories = cleanSecId === 'categories' || cleanSecId.includes('categories');
    let isShowcase = cleanSecId === 'showcase' || cleanSecId.includes('showcase') || cleanSecId.includes('product');
    let isOffer = cleanSecId === 'offer' || cleanSecId.includes('offer') || cleanSecId.includes('coupon') || cleanSecId === 'marquee';

    let isCustomerLogin = cleanSecId === 'customer-login' || cleanSecId === 'main_login' || cleanSecId === 'login' || cleanSecId.includes('login');
    let isCustomerRegister = cleanSecId === 'customer-register' || cleanSecId === 'main_register' || cleanSecId === 'register' || cleanSecId.includes('register');


    let foundSec = null;

    if (isHeader) {
      foundSec = {
        id: 'header',
        name: 'Store Header & Navigation',
        file: 'sections/header.liquid',
        icon: 'menu',
        desc: 'Global storefront navigation, logo branding, and search',
        properties: [
          { id: 'header_style', label: 'Header Visual Architecture', type: 'select', options: [{ value: 'sovereign_capsule', label: 'Sovereign Floating Capsule (Image 3)' }, { value: 'edge_to_edge', label: 'Edge-to-Edge Bar' }, { value: 'split_nav_center_logo', label: 'Split Nav Center Logo' }, { value: 'minimalist_inline', label: 'Minimalist Inline' }], default: 'sovereign_capsule' },
          { id: 'brand_title', label: 'Store Brand Title', type: 'text', default: 'Delhi 6' },
          { id: 'tagline', label: 'Brand Provenance Tagline', type: 'text', default: 'Govt GI Tag Provenance Certified · Jaipur Guild' },
          { id: 'logo_url', label: 'Emblem / Logo Image', type: 'image_picker', default: '' },
          { id: 'logo_height', label: 'Logo Height (px)', type: 'range', min: 20, max: 120, step: 2, unit: 'px', default: 42 },
          { id: 'signin_style', label: 'Customer Sign-In Button Style', type: 'select', options: [{ value: 'pill_capsule', label: 'Pill Capsule (Sign In)' }, { value: 'solid_emerald', label: 'Solid Emerald Button' }, { value: 'outline_icon', label: 'Outline with Icon' }, { value: 'avatar_dropdown', label: 'Customer Avatar (Ananya D. VIP)' }], default: 'pill_capsule' },
          { id: 'cart_button_style', label: 'Cart Button Presentation', type: 'select', options: [{ value: 'emerald_pill', label: 'Emerald Gradient Pill (Cart 3)' }, { value: 'badge_counter', label: 'Badge Counter Icon' }, { value: 'minimal_icon', label: 'Minimal Shopping Bag' }], default: 'emerald_pill' },
          { id: 'menu_position', label: 'Navigation Menu Position', type: 'select', options: [{ value: 'left', label: 'Left Aligned' }, { value: 'center', label: 'Center Aligned' }, { value: 'right', label: 'Right Aligned' }], default: 'center' },
          { id: 'enable_sticky_header', label: 'Sticky Header Mode', type: 'select', options: [{ value: 'always', label: 'Always Sticky' }, { value: 'on_scroll_up', label: 'On Scroll Up' }, { value: 'none', label: 'None' }], default: 'always' },
          { id: 'show_search', label: 'Show Search Bar', type: 'checkbox', default: true },
          { id: 'show_country', label: 'Show Currency / Country Selector', type: 'checkbox', default: true },

          { id: 'show_currency', label: 'Show Currency Selector', type: 'checkbox', default: true },
          { id: 'default_currency', label: 'Default Storefront Currency', type: 'select', options: [{ value: 'INR ₹', label: 'INR (₹ Indian Rupee)' }, { value: 'USD $', label: 'USD ($ US Dollar)' }, { value: 'EUR €', label: 'EUR (€ Euro)' }, { value: 'GBP £', label: 'GBP (£ British Pound)' }, { value: 'AED د.إ', label: 'AED (د.إ UAE Dirham)' }, { value: 'SGD S$', label: 'SGD (S$ Singapore Dollar)' }], default: 'INR ₹' },
          { id: 'background_color', label: 'Header Background Color', type: 'color', default: '#ffffff' },
          { id: 'text_color', label: 'Header Text & Link Color', type: 'color', default: '#0f172a' }
        ],
        acceptedBlocks: [
          { type: 'menu_item', name: 'Navigation Menu Item', fields: ['title', 'url'] }
        ]
      };
    } else if (isAnnouncement) {
      foundSec = {
        id: 'announcement-bar',
        name: 'Announcement Bar',
        file: 'sections/announcement-bar.liquid',
        icon: 'campaign',
        desc: 'Urgent festive ticker & promotional ribbon',
        properties: [
          { id: 'announcement_style', label: 'Announcement Ribbon Style', type: 'select', options: [{ value: 'gradient_ribbon', label: 'Festive Gradient Ribbon (Image 3)' }, { value: 'marquee_ticker', label: 'Marquee Ticker (Continuous)' }, { value: 'minimal_pill', label: 'Minimal Clean Pill' }, { value: 'split_multislide', label: 'Split Multi-Slide' }], default: 'gradient_ribbon' },
          { id: 'text', label: 'Announcement Message', type: 'text', default: '🪔 DIWALI MAHOTSAV: Flat 30% OFF using coupon DIWALI30 | Free pan-India air delivery over ₹499!' },
          { id: 'code_text', label: 'Coupon Tag Banner', type: 'text', default: 'Use Code: Delhi30' },
          { id: 'show_timer', label: 'Display Countdown Timer', type: 'checkbox', default: true },
          { id: 'timer_text', label: 'Countdown Timer Clock', type: 'text', default: '02d : 14h : 36m' },
          { id: 'show_close', label: 'Show Close / Dismiss (✕) Button', type: 'checkbox', default: true },
          { id: 'bg_color', label: 'Background Color', type: 'color', default: '#ea580c' },
          { id: 'text_color', label: 'Text & Tag Color', type: 'color', default: '#ffffff' },
          { id: 'link', label: 'Banner Target Link', type: 'text', default: '/catalog' },
          { id: 'speed', label: 'Ticker Rotation Speed (seconds)', type: 'range', min: 2, max: 15, step: 1, unit: 's', default: 5 }
        ],
        acceptedBlocks: [
          { type: '_announcement', name: 'Announcement Slide', fields: ['text', 'code_text', 'link'] }
        ]
      };
    } else if (isHeroOrSlideshow) {
      foundSec = {
        id: 'slideshow',
        name: 'Slideshow / Hero Banner',
        file: 'sections/slideshow.liquid',
        icon: 'view_carousel',
        desc: 'Dynamic half-page & full-width hero presentation',
        properties: [
          { id: 'hero_style', label: 'Hero Section Visual Style', type: 'select', options: [{ value: 'split_showcase', label: 'Split Sovereign Showcase (Image 3)' }, { value: 'full_bleed_cinematic', label: 'Full Bleed Cinematic' }, { value: 'centered_editorial', label: 'Centered Editorial' }, { value: 'card_slider', label: 'Card Slider' }], default: 'split_showcase' },
          { id: 'slide_badge', label: 'Top Badge Pill', type: 'text', default: '✨ JAIPUR GUILD EXCLUSIVE • 0% COMMISSION' },
          { id: 'heading', label: 'Main Headline', type: 'text', default: 'Sacred Metallurgy & Sovereign Indian Metalwork' },
          { id: 'text', label: 'Subheading Description', type: 'textarea', default: 'Hand-engraved Moradabad brassware, 5-wick Aarti deepams, and authentic Kashmiri textiles delivered straight from heritage artisan workshops.' },
          { id: 'button_label', label: 'Primary CTA Button Label', type: 'text', default: 'Explore Collection ↗' },
          { id: 'button_link', label: 'Primary CTA Link', type: 'text', default: '#showcase' },
          { id: 'button_label_2', label: 'Secondary CTA Button Label', type: 'text', default: 'Direct UPI 0% Fee ⚡' },
          { id: 'button_link_2', label: 'Secondary CTA Link', type: 'text', default: '#offers' },
          { id: 'slide_nav_style', label: 'Slide Navigation Indicator', type: 'select', options: [{ value: 'counter_stepper', label: 'Counter Stepper (Slide 1 of 3)' }, { value: 'dots', label: 'Pagination Dots' }, { value: 'progress_bar', label: 'Progress Bar' }], default: 'counter_stepper' },
          { id: 'trust_pill_text', label: 'Trust Assurance Pill', type: 'text', default: 'BlueDart 24h Express · 0% Escrow Protection' },
          { id: 'image_1', label: 'Diya Showcase Visual Image', type: 'image_picker', default: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=800&q=80' },
          { id: 'bg_color', label: 'Hero Background Color', type: 'color', default: '#0f291e' },
          { id: 'slide_height', label: 'Slide Height', type: 'select', options: [{ value: 'medium', label: 'Medium (540px)' }, { value: 'small', label: 'Small (420px)' }, { value: 'large', label: 'Large (680px)' }, { value: 'custom', label: 'Full Viewport' }], default: 'medium' }
        ],
        acceptedBlocks: [
          { type: 'slide', name: 'Hero Slide', blockFile: 'blocks/slide.liquid', fields: ['heading', 'text', 'button_label', 'button_link', 'image'] }
        ]
      };
    } else if (isCategories) {
      foundSec = {
        id: 'categories',
        name: 'Curated Categories Strip',
        file: 'sections/categories.liquid',
        icon: 'category',
        desc: 'Direct artisan guild category pills with SKU count',
        properties: [
          { id: 'category_style', label: 'Category Card Architecture', type: 'select', options: [{ value: 'compact_pill_grid', label: 'Compact 6-Guild Pill Grid (Image 4)' }, { value: 'image_cards', label: 'Large Image Cards' }, { value: 'floating_chips', label: 'Horizontal Scroll Chips' }], default: 'compact_pill_grid' },
          { id: 'heading', label: 'Section Title', type: 'text', default: 'CURATED CRAFT CATEGORIES' },
          { id: 'subheading', label: 'Guild Subtitle', type: 'text', default: '6 Specialized Guilds' },
          { id: 'columns', label: 'Grid Columns', type: 'select', options: [{ value: '4', label: '4 Columns' }, { value: '6', label: '6 Columns (Standard)' }, { value: '8', label: '8 Columns' }], default: '6' },
          { id: 'show_sku_count', label: 'Display SKU Count on Badges', type: 'checkbox', default: true }
        ],
        acceptedBlocks: []
      };
    } else if (isShowcase) {
      foundSec = {
        id: 'product_showcase',
        name: 'Product Showcase & Cards',
        file: 'sections/product-showcase.liquid',
        icon: 'inventory_2',
        desc: 'Authentic sovereign product cards with ratings & instant cart actions',
        properties: [
          { id: 'showcase_style', label: 'Product Card Architecture', type: 'select', options: [{ value: 'sovereign_cards', label: 'Sovereign Product Cards (Image 4)' }, { value: 'carousel_slider', label: 'Carousel Slider' }, { value: 'lookbook', label: 'Masonry Lookbook' }], default: 'sovereign_cards' },
          { id: 'heading', label: 'Section Title', type: 'text', default: 'Featured Sovereign Products' },
          { id: 'subheading', label: 'Section Subtitle', type: 'text', default: 'GI-certified products with dynamic price tags, discounts & instant cart actions.' },
          { id: 'view_all_text', label: 'View All Link Label', type: 'text', default: 'View All 18 ↗' },
          { id: 'columns', label: 'Products Per Row', type: 'select', options: [{ value: '3', label: '3 Columns' }, { value: '4', label: '4 Columns (Standard)' }], default: '4' },
          { id: 'quick_add_style', label: 'Quick Add Button Style', type: 'select', options: [{ value: 'hover_only', label: 'Slide Up on Hover' }, { value: 'always_visible', label: 'Always Visible' }, { value: 'compact_pill', label: 'Compact Pill' }], default: 'hover_only' },

          { id: 'card_style', label: 'Product Card Frame & Style', type: 'select', options: [
            { value: 'sovereign_cards', label: 'Default Clean Sovereign' },
            { value: 'bordered_flat', label: 'Bordered Flat (Subtle Frame)' },
            { value: 'elevated_modern', label: 'Elevated Modern (Drop Shadow)' },
            { value: 'flush_borderless', label: 'Flush (Borderless Minimal)' },
            { value: 'glassmorphic', label: 'Glassmorphic Frosted (Translucent Glow)' },
            { value: 'festive_gold', label: 'Festive Gold Rim (Jaipur Heritage Deluxe)' }
          ], default: 'sovereign_cards' },
          { id: 'card_corner_radius', label: 'Card Corner Rounding', type: 'select', options: [
            { value: 'rounded-none', label: 'Sharp Corners (0px)' },
            { value: 'rounded-lg', label: 'Subtle Rounded (8px)' },
            { value: 'rounded-2xl', label: 'Modern Rounded (16px)' },
            { value: 'rounded-3xl', label: 'Soft Pill Rounded (24px)' }
          ], default: 'rounded-2xl' },
          { id: 'image_ratio', label: 'Product Image Aspect Ratio', type: 'select', options: [
            { value: 'aspect-square', label: '1:1 Square (Balanced)' },
            { value: 'aspect-[3/4]', label: '3:4 Portrait (Fashion & Textiles)' },
            { value: 'aspect-[4/3]', label: '4:3 Standard Photo' },
            { value: 'aspect-[16/9]', label: '16:9 Cinematic Landscape' }
          ], default: 'aspect-square' },
          { id: 'image_fit', label: 'Image Object Fit', type: 'select', options: [
            { value: 'object-cover', label: 'Cover (Fill Frame)' },
            { value: 'object-contain', label: 'Contain (Fit Whole Product)' }
          ], default: 'object-cover' },
          { id: 'card_padding', label: 'Card Inner Padding', type: 'select', options: [
            { value: 'p-3', label: 'Compact Padding (12px)' },
            { value: 'p-4', label: 'Standard Padding (16px)' },
            { value: 'p-6', label: 'Spacious Luxury Padding (24px)' }
          ], default: 'p-4' },
          { id: 'badge_style', label: 'Offer & GI Tag Badge Style', type: 'select', options: [
            { value: 'pill', label: 'Curved Pill Badge' },
            { value: 'ribbon', label: 'Corner Banner Ribbon' },
            { value: 'neon', label: 'Glowing Neon Border Tag' },
            { value: 'minimal', label: 'Minimal Monochrome Tag' }
          ], default: 'pill' },
          { id: 'show_stars', label: 'Show Star Ratings & Review Counts', type: 'checkbox', default: true },
          { id: 'show_vendor', label: 'Show Karigar Guild Tag / Provenance', type: 'checkbox', default: true },
          { id: 'show_provenance', label: 'Show Govt GI Tag Badge', type: 'checkbox', default: true },
          { id: 'show_discount_badge', label: 'Show Percentage Discount Badge', type: 'checkbox', default: true },
          { id: 'show_savings_amount', label: 'Show Savings Amount (e.g. Save ₹700)', type: 'checkbox', default: true },
          { id: 'show_mrp', label: 'Show MRP Strikethrough Price', type: 'checkbox', default: true },
          { id: 'show_view_all', label: 'Show "View All" Collection Link', type: 'checkbox', default: true },
          { id: 'price_format', label: 'Price Display Format', type: 'select', options: [
            { value: 'symbol', label: '₹1,299 (Symbol Only)' },
            { value: 'code', label: 'INR 1,299 (Currency Code)' },
            { value: 'both', label: 'INR ₹1,299 (Full Format)' }
          ], default: 'symbol' },

        ],
        acceptedBlocks: []
      };
    } else if (isOffer) {
      foundSec = {
        id: 'offer_banner',
        name: 'Sovereign Coupon Banner',
        file: 'sections/offer-banner.liquid',
        icon: 'local_offer',
        desc: 'Interactive festive discount coupon banner with 1-click cart apply',
        properties: [
          { id: 'banner_style', label: 'Coupon Bar Visual Style', type: 'select', options: [{ value: 'sovereign_gradient_bar', label: 'Sovereign Gradient Bar (Image 4)' }, { value: 'floating_pill', label: 'Floating Pill' }, { value: 'festive_marquee', label: 'Festive Glowing Strip' }], default: 'sovereign_gradient_bar' },
          { id: 'label', label: 'Top Small Pill Label', type: 'text', default: 'SOVEREIGN COUPON CODE' },
          { id: 'coupon_code', label: 'Discount Code', type: 'text', default: 'DIWALI30' },
          { id: 'heading', label: 'Offer Headline', type: 'text', default: 'Use code DIWALI30 on checkout' },
          { id: 'subtext', label: 'Offer Terms Description', type: 'textarea', default: 'Save flat ₹900 on orders above ₹3,000. Verified automatic discount with zero UPI processing fees.' },
          { id: 'cta_text', label: 'CTA Button Text', type: 'text', default: 'Apply Coupon to Cart ↗' }
        ],
        acceptedBlocks: []
      };
    } else if (isContact) {
      foundSec = {
        id: 'map_contact',
        name: 'Store Map & Contact Form',
        file: 'sections/map-contact.liquid',
        icon: 'contact_mail',
        desc: 'Physical studio locator and direct artisan inquiry form',
        properties: [
          { id: 'map_style', label: 'Layout Architecture', type: 'select', options: [{ value: 'split_workshop_map', label: 'Split Workshop & Inquiry Form (Image 5)' }, { value: 'stacked_centered', label: 'Stacked Centered' }], default: 'split_workshop_map' },
          { id: 'workshop_title', label: 'Studio Section Heading', type: 'text', default: 'Store Locator & Physical Workshop' },
          { id: 'store_address', label: 'Physical Studio Address', type: 'textarea', default: 'ArtisanCrafts Flagship Studio\nJohari Bazaar, Near Hawa Mahal, Jaipur, Rajasthan 302003' },
          { id: 'store_phone', label: 'Helpline Phone Number', type: 'text', default: '+91 98223 99887' },
          { id: 'gstin', label: 'Studio GSTIN', type: 'text', default: '08AAACP1234F1Z8' },
          { id: 'map_pin_title', label: 'Interactive Map Pin Title', type: 'text', default: 'Jaipur Craft Guild Studio' },
          { id: 'map_hours', label: 'Visiting Hours', type: 'text', default: 'Open Today: 10:00 AM - 8:30 PM IST' },
          { id: 'inquiry_title', label: 'Direct Inquiry Form Heading', type: 'text', default: 'Direct Artisan Guild Inquiry' },
          { id: 'submit_button_label', label: 'Submit Button Label', type: 'text', default: 'Send Direct Inquiry ↗' }
        ],
        acceptedBlocks: []
      };

    } else if (isCustomerLogin) {
      foundSec = {
        id: 'customer-login',
        name: 'Customer Sign In Portal',
        file: 'sections/main-login.liquid',
        icon: 'login',
        desc: 'Interactive customer authentication with Email, Phone OTP & demo sign-in',
        properties: [
          { id: 'title', label: 'Sign In Headline', type: 'text', default: 'Customer Sign In' },
          { id: 'subtitle', label: 'Subheading Description', type: 'text', default: 'Access your GI tag certificates, live Bharat OS tracking & sovereign rewards' },
          { id: 'show_phone_otp', label: 'Enable Phone OTP Verification', type: 'checkbox', default: false },
          { id: 'show_demo_fill', label: 'Show Quick-Fill Demo Credentials Button', type: 'checkbox', default: true },
          { id: 'card_style', label: 'Auth Card Architecture', type: 'select', options: [{ value: 'elevated', label: 'Elevated Modern (Drop Shadow)' }, { value: 'bordered', label: 'Bordered Flat' }, { value: 'glassmorphic', label: 'Glassmorphic Frosted' }], default: 'elevated' },
          { id: 'button_style', label: 'Submit Button Style', type: 'select', options: [{ value: 'emerald_gradient', label: 'Emerald Gradient Pill' }, { value: 'royal_gold', label: 'Royal Gold Sovereign' }, { value: 'monochrome', label: 'Clean Monochrome' }], default: 'emerald_gradient' }
        ],
        acceptedBlocks: []
      };
    } else if (isCustomerRegister) {
      foundSec = {
        id: 'customer-register',
        name: 'Customer Registration Portal',
        file: 'sections/main-register.liquid',
        icon: 'person_add',
        desc: 'New customer onboarding form with mobile number, OTP & terms consent',
        properties: [
          { id: 'title', label: 'Registration Headline', type: 'text', default: 'Create Customer Account' },
          { id: 'subtitle', label: 'Subheading Description', type: 'text', default: 'Join the sovereign artisan collective for zero-markup GI authenticated crafts' },
          { id: 'require_phone', label: 'Require Mobile (+91) Number', type: 'checkbox', default: true },
          { id: 'terms_checkbox', label: 'Display Terms of Service Checkbox', type: 'checkbox', default: true },
          { id: 'terms_text', label: 'Terms Consent Notice Text', type: 'text', default: 'I agree to the Sovereign Bharat OS Terms of Service and Privacy Policy' },
          { id: 'card_style', label: 'Auth Card Architecture', type: 'select', options: [{ value: 'elevated', label: 'Elevated Modern (Drop Shadow)' }, { value: 'bordered', label: 'Bordered Flat' }, { value: 'glassmorphic', label: 'Glassmorphic Frosted' }], default: 'elevated' },
          { id: 'button_style', label: 'Submit Button Style', type: 'select', options: [{ value: 'emerald_gradient', label: 'Emerald Gradient Pill' }, { value: 'royal_gold', label: 'Royal Gold Sovereign' }, { value: 'monochrome', label: 'Clean Monochrome' }], default: 'emerald_gradient' }
        ],
        acceptedBlocks: []
      };

    } else if (isFooter) {
      foundSec = {
        id: 'footer',
        name: 'Modern Footer & Compliance',
        file: 'sections/footer.liquid',
        icon: 'call_to_action',
        desc: 'Sovereign 4-column trust, compliance, and social media connectivity',
        properties: [
          { id: 'footer_style', label: 'Footer Layout Architecture', type: 'select', options: [{ value: 'sovereign_four_column', label: 'Sovereign 4-Column Layout (Image 5)' }, { value: 'minimal_2col', label: 'Minimal 2-Column' }], default: 'sovereign_four_column' },
          { id: 'brand_story', label: 'Brand Story & Guild Mission', type: 'textarea', default: 'Sovereign Indian metalwork & handlooms delivered direct from regional artisan guilds. 0% platform commission guaranteed.' },
          { id: 'gstin', label: 'GSTIN Compliance Badge', type: 'text', default: 'GSTIN: 08AAACP1234F1Z8' },
          { id: 'copyright', label: 'Statutory Copyright Notice', type: 'text', default: '© 2026 ArtisanCrafts by Priya · Built on SellerHub Sovereign Bharat OS' },
          { id: 'social_whatsapp', label: 'WhatsApp Order Help Number', type: 'text', default: '+91 98223 99887' },
          { id: 'social_instagram', label: 'Instagram Profile URL', type: 'text', default: 'https://instagram.com/artisancrafts' },
          { id: 'social_facebook', label: 'Facebook Page URL', type: 'text', default: 'https://facebook.com/artisancrafts' },
          { id: 'newsletter_heading', label: 'Newsletter Heading', type: 'text', default: 'FESTIVE NEWSLETTER' },
          { id: 'newsletter_subtext', label: 'Newsletter Subheading', type: 'text', default: 'Subscribe for weekly artisan drops & special coupon codes.' }
        ],
        acceptedBlocks: [
          { type: 'footer_column', name: 'Navigation Column', fields: ['title', 'links'] }
        ]
      };
    } else {
      // Find in Section Groups Catalog A-E
      for (const [gKey, group] of Object.entries(SECTION_GROUPS_CATALOG)) {
        const s = group.sections.find(item => item.id === cleanSecId);
        if (s) {
          foundSec = s;
          break;
        }
      }

      if (!foundSec) {
        foundSec = {
          id: cleanSecId,
          name: (targetEl && targetEl.getAttribute('data-component-name')) || `Component (${cleanSecId})`,
          file: 'sections/custom-liquid.liquid',
          icon: 'tune',
          desc: 'Point-and-click customized element',
          properties: [
            { id: 'text_content', label: 'Text Content', type: 'text', default: targetEl ? targetEl.innerText.trim() : '' },
            { id: 'font_size', label: 'Font Size', type: 'select', options: [{ value: '12px', label: 'Small (12px)' }, { value: '14px', label: 'Base (14px)' }, { value: '18px', label: 'Medium (18px)' }, { value: '24px', label: 'Large (24px)' }, { value: '36px', label: 'Display (36px)' }], default: '14px' },
            { id: 'fg_color', label: 'Text Color', type: 'color', default: '#0f172a' },
            { id: 'bg_color', label: 'Background Color', type: 'color', default: '#ffffff' }
          ],
          acceptedBlocks: []
        };
      }
    }

    // Update Header of Inspector Sidebar
    const titleEl = document.getElementById('sidebar-inspector-title');
    const fileEl = document.getElementById('sidebar-inspector-file');
    if (titleEl) titleEl.textContent = foundSec.name;
    if (fileEl) fileEl.textContent = foundSec.file;

    // Build Form Content
    const bodyEl = document.getElementById('sidebar-inspector-body');
    if (bodyEl) {
      let formHtml = '';

      // Subcomponent Focused Pill
      if (subcomponent) {
        formHtml += `
          <div class="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center gap-2">
            <span class="material-symbols-outlined text-sm">adjust</span>
            <span>Editing Element: <strong>${subcomponent.toUpperCase()}</strong></span>
          </div>
        `;
      }

      // Helper function to render a single property form control
      function renderPropControl(prop) {
        const inputId = `prop-${foundSec.id}-${prop.id}`;
        const cachedVal = window.customizerSectionSettingsCache[cleanSecId]?.[prop.id];
        const val = cachedVal !== undefined ? cachedVal : prop.default;

        let ctrl = `<div class="space-y-1.5">`;
        ctrl += `
          <div class="flex items-center justify-between">
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300">${prop.label}</label>
            ${prop.type === 'range' ? `<span id="${inputId}-val" class="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">${val}${prop.unit || ''}</span>` : ''}
          </div>
        `;

        if (prop.type === 'select') {
          ctrl += `
            <select id="${inputId}" onchange="window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
              ${prop.options.map(opt => `<option value="${opt.value}" ${opt.value === val ? 'selected' : ''}>${opt.label}</option>`).join('')}
            </select>
          `;
        } else if (prop.type === 'range') {
          ctrl += `
            <div class="flex items-center gap-3">
              <input type="range" id="${inputId}" min="${prop.min}" max="${prop.max}" step="${prop.step}" value="${val}" oninput="document.getElementById('${inputId}-val').textContent = this.value + '${prop.unit || ''}'; window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="flex-1 accent-emerald-500 cursor-pointer">
            </div>
          `;
        } else if (prop.type === 'checkbox') {
          ctrl += `
            <label class="flex items-center gap-2.5 cursor-pointer p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors">
              <input type="checkbox" id="${inputId}" ${val ? 'checked' : ''} onchange="window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.checked)" class="w-4 h-4 rounded text-emerald-500 accent-emerald-500 cursor-pointer">
              <span class="text-xs text-slate-700 dark:text-slate-300 font-medium">Enable / Display on storefront</span>
            </label>
          `;
        } else if (prop.type === 'grid9') {
          ctrl += `
            <input type="hidden" id="${inputId}" value="${val}">
            <div class="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-100 dark:bg-white/5 max-w-[200px]">
              ${['top-left', 'top-center', 'top-right', 'middle-left', 'middle-center', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right'].map(pos => `
                <button type="button" onclick="window.selectGrid9Position('${inputId}', '${pos}', this)" class="grid9-btn py-1.5 text-[9px] font-mono rounded ${pos === val ? 'bg-emerald-500 text-slate-950 font-bold shadow' : 'bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-200'}" title="${pos}">
                  ${pos.replace('-', ' ')}
                </button>
              `).join('')}
            </div>
          `;
        } else if (prop.type === 'image_picker' || prop.type === 'video_picker') {
          const isVideo = prop.type === 'video_picker';
          ctrl += `
            <div class="space-y-2">
              <div class="flex items-center gap-2">
                <input type="text" id="${inputId}" value="${val || ''}" oninput="window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" placeholder="${isVideo ? 'Video URL (/uploads/...)' : 'Image URL (https://...)'}" class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
                ${val && !isVideo ? `<img src="${val}" class="w-9 h-9 rounded-xl object-cover border border-slate-200 shadow-sm shrink-0" alt="Thumb">` : ''}
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="window.openStoreAssetsLibraryModal('all')" class="flex-1 py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-xs">photo_library</span>
                  <span>Assets Library</span>
                </button>
                <button type="button" onclick="window.openQuickAssetUploadModal('images', '${inputId}')" class="py-1.5 px-2.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-[10px] hover:bg-emerald-500 hover:text-slate-950 transition-colors flex items-center gap-1 cursor-pointer">
                  <span class="material-symbols-outlined text-xs">upload</span>
                  <span>+ Image</span>
                </button>
                <button type="button" onclick="window.openQuickAssetUploadModal('videos', '${inputId}')" class="py-1.5 px-2.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold text-[10px] hover:bg-amber-500 hover:text-slate-950 transition-colors flex items-center gap-1 cursor-pointer">
                  <span class="material-symbols-outlined text-xs">movie</span>
                  <span>+ Video</span>
                </button>
              </div>
            </div>
          `;
        } else if (prop.type === 'color') {
          ctrl += `
            <div class="flex items-center gap-2.5">
              <input type="color" id="${inputId}" value="${val}" oninput="document.getElementById('${inputId}-text').value = this.value; window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="w-9 h-9 rounded-xl cursor-pointer border-0 shadow-sm shrink-0">
              <input type="text" id="${inputId}-text" value="${val}" oninput="document.getElementById('${inputId}').value = this.value; window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
            </div>
          `;
        } else if (prop.type === 'textarea' || prop.type === 'richtext') {
          ctrl += `
            <textarea id="${inputId}" rows="3" oninput="window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">${val}</textarea>
          `;
        } else {
          ctrl += `
            <input type="text" id="${inputId}" value="${val}" oninput="window.onCustomizerLiveInput('${foundSec.id}', '${prop.id}', this.value)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
          `;
        }

        ctrl += `</div>`;
        return ctrl;
      }

      // Categorize Properties into Clean Structured Cards
      const contentProps = foundSec.properties.filter(p => ['text', 'textarea', 'richtext'].includes(p.type));
      const mediaProps = foundSec.properties.filter(p => ['image_picker', 'video_picker'].includes(p.type));
      const layoutProps = foundSec.properties.filter(p => ['select', 'range', 'checkbox', 'grid9'].includes(p.type));
      const colorProps = foundSec.properties.filter(p => p.type === 'color');

      // Card 1: Content & Texts
      if (contentProps.length > 0) {
        formHtml += `
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-2">
              <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                <span class="material-symbols-outlined text-sm text-emerald-500">title</span>
                <span>Content &amp; Text</span>
              </div>
              <span class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">${contentProps.length} fields</span>
            </div>
            ${contentProps.map(p => renderPropControl(p)).join('')}
          </div>
        `;
      }

      // Card 2: Media & Assets
      if (mediaProps.length > 0) {
        formHtml += `
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-2">
              <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                <span class="material-symbols-outlined text-sm text-indigo-500">photo_library</span>
                <span>Media &amp; Visual Assets</span>
              </div>
              <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded">High-Res</span>
            </div>
            ${mediaProps.map(p => renderPropControl(p)).join('')}
          </div>
        `;
      }

      // Card 3: Layout & Sizing
      if (layoutProps.length > 0) {
        formHtml += `
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-2">
              <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                <span class="material-symbols-outlined text-sm text-amber-500">tune</span>
                <span>Layout &amp; Dimensions</span>
              </div>
              <span class="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded">Adaptive</span>
            </div>
            ${layoutProps.map(p => renderPropControl(p)).join('')}
          </div>
        `;
      }

      // Card 4: Colors & Style
      if (colorProps.length > 0) {
        formHtml += `
          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-2">
              <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                <span class="material-symbols-outlined text-sm text-rose-500">palette</span>
                <span>Colors &amp; Styling</span>
              </div>
              <span class="text-[10px] font-mono text-rose-600 dark:text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded">Palette</span>
            </div>
            ${colorProps.map(p => renderPropControl(p)).join('')}
          </div>
        `;
      }

      // Header Specialized Navigation Items Manager
      if (isHeader) {
        formHtml += `
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">Header Menu Navigation</span>
              <button type="button" onclick="window.addHeaderMenuItem()" class="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] hover:bg-emerald-400 cursor-pointer">+ Add Link</button>
            </div>
            <div id="header-nav-items-container" class="space-y-2">
              ${window.headerNavMenuItems.map((item, mIdx) => `
                <div class="p-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center gap-2">
                  <input type="text" value="${item.label}" oninput="window.updateHeaderMenuItem(${mIdx}, 'label', this.value)" placeholder="Label" class="w-1/2 px-2 py-1 rounded bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold">
                  <input type="text" value="${item.url}" oninput="window.updateHeaderMenuItem(${mIdx}, 'url', this.value)" placeholder="URL" class="flex-1 px-2 py-1 rounded bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
                  <button type="button" onclick="window.removeHeaderMenuItem(${mIdx})" class="text-rose-500 hover:text-rose-600 text-xs p-1">✕</button>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }

      // Child Blocks Manager
      if (foundSec.acceptedBlocks && foundSec.acceptedBlocks.length > 0) {
        formHtml += `
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">Child Blocks</span>
              <div class="flex items-center gap-1">
                ${foundSec.acceptedBlocks.map(ab => `
                  <button type="button" onclick="window.addBlockToCurrentSection('${ab.type}')" class="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] hover:bg-emerald-400 cursor-pointer">+ ${ab.name}</button>
                `).join('')}
              </div>
            </div>
            <div id="sidebar-inspector-blocks-list" class="space-y-2">
              ${foundSec.acceptedBlocks.map((b, bIdx) => `
                <div class="p-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-xs text-slate-900 dark:text-white">${b.name} #${bIdx + 1}</span>
                    <button type="button" onclick="this.parentElement.parentElement.remove(); window.saveSectionSettingsFromSidebar('${foundSec.id}');" class="text-rose-500 text-xs hover:text-rose-600">✕</button>
                  </div>
                  ${(b.fields || ['heading', 'text']).map(fld => `
                    <div>
                      <label class="block text-[10px] font-mono text-slate-500 uppercase">${fld.replace('_', ' ')}</label>
                      <input type="text" id="block-${b.type}-${bIdx}-${fld}" oninput="window.onCustomizerBlockLiveInput('${foundSec.id}', '${b.type}', '${fld}', this.value)" value="${fld === 'heading' ? 'Artisan Showcase Highlight' : (fld === 'price' ? '₹2,499' : (fld === 'button_label' ? 'Shop Collection' : ''))}" class="w-full px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                    </div>
                  `).join('')}
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }

      // Remove Section Action Button (Shopify Customizer Standard)
      formHtml += `
        <div class="pt-2">
          <button type="button" onclick="window.removeCurrentSectionFromCustomizer('${foundSec.id}')" class="w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 border border-rose-500/20 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-sm">delete</span>
            <span>Remove Section</span>
          </button>
        </div>
      `;

      bodyEl.innerHTML = formHtml;
    }

    // Open Secondary Sidebar & Backdrop
    const secondarySidebar = document.getElementById('theme-component-inspector-sidebar');
    const backdrop = document.getElementById('visual-customizer-backdrop');
    if (backdrop) {
      backdrop.classList.remove('opacity-0');
      backdrop.classList.add('opacity-100');
      if (window.innerWidth < 1024) {
        backdrop.classList.remove('pointer-events-none');
        backdrop.classList.add('pointer-events-auto');
      } else {
        backdrop.classList.remove('pointer-events-auto');
        backdrop.classList.add('pointer-events-none');
      }
    }
    if (secondarySidebar) {
      secondarySidebar.classList.remove('-translate-x-full');
      secondarySidebar.classList.add('translate-x-0');
    }
  };

  window.closeComponentInspectorSidebar = function () {
    const secondarySidebar = document.getElementById('theme-component-inspector-sidebar');
    if (secondarySidebar) {
      secondarySidebar.classList.remove('translate-x-0');
      secondarySidebar.classList.add('-translate-x-full');
    }
    // Restore toolbar if editor mode is active and user didn't close or collapse it
    if (window.isVisualEditorActive && !window.isToolbarClosedByUser && !window.isToolbarCollapsed) {
      const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
      if (floatingToolbar) {
        floatingToolbar.classList.remove('hidden');
        floatingToolbar.style.display = '';
      }
    }
  };

  window.selectGrid9Position = function (hiddenInputId, posValue, btnEl) {
    const input = document.getElementById(hiddenInputId);
    if (input) input.value = posValue;

    if (btnEl && btnEl.parentElement) {
      btnEl.parentElement.querySelectorAll('.grid9-btn').forEach(b => {
        b.className = 'grid9-btn py-1.5 text-[9px] font-mono rounded bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-200';
      });
      btnEl.className = 'grid9-btn py-1.5 text-[9px] font-mono rounded bg-emerald-500 text-slate-950 font-bold shadow';
    }
  };

  window.saveSectionSettingsFromSidebar = function (sectionId, silent = false, autoDisappear = false) {
    const secId = sectionId || window.activeCustomizerSectionId || 'slideshow';
    const storeId = window.getActiveStoreId();
    const page = window.currentCustomizerPage || 'index';

    // 1. Start with any existing cached settings in memory as baseline
    const settings = Object.assign({}, (window.customizerSectionSettingsCache && window.customizerSectionSettingsCache[secId]) || {});

    // 2. Overlay live inputs from DOM (DOM inputs ALWAYS take precedence over cache)
    document.querySelectorAll(`[id^="prop-${secId}-"]`).forEach(input => {
      const propId = input.id.replace(`prop-${secId}-`, '');
      if (input.type === 'checkbox') {
        settings[propId] = input.checked;
      } else {
        settings[propId] = input.value;
      }
    });

    // 3. Update in-memory cache with merged latest values
    window.customizerSectionSettingsCache = window.customizerSectionSettingsCache || {};
    window.customizerSectionSettingsCache[secId] = Object.assign({}, settings);

    // Auto-map common section settings into elementOverrides for instant live storefront hydration
    window.elementOverrides = window.elementOverrides || {};
    const cleanSec = secId.replace(/^sec_/, '');
    if (cleanSec === 'header') {
      if (settings.brand_title) window.elementOverrides['store-brand-name'] = { title: settings.brand_title };
      if (settings.logo_url) window.elementOverrides['store-brand-logo-img'] = { imageUrl: settings.logo_url };
    } else if (cleanSec === 'announcement' || cleanSec === 'announcement-bar') {
      if (settings.text) window.elementOverrides['preview-section-sec_announcement'] = { title: settings.text };
      if (settings.code_text) window.elementOverrides['announcement-tag'] = { title: settings.code_text };
    } else if (cleanSec === 'slideshow' || cleanSec === 'hero') {
      if (settings.heading) window.elementOverrides['preview-hero-title'] = { title: settings.heading };
      if (settings.text) window.elementOverrides['preview-hero-desc'] = { description: settings.text };
      if (settings.slide_badge) window.elementOverrides['preview-hero-badge'] = { badge: settings.slide_badge };
      if (settings.image_1 || settings.image) window.elementOverrides['preview-hero-img'] = { imageUrl: settings.image_1 || settings.image };
      if (settings.button_label) window.elementOverrides['preview-hero-cta1'] = { cta1: settings.button_label };
      if (settings.button_label_2) window.elementOverrides['preview-hero-cta2'] = { cta2: settings.button_label_2 };
    } else if (cleanSec === 'footer') {
      if (settings.brand_story) window.elementOverrides['preview-footer-brand-story'] = { description: settings.brand_story };
      if (settings.gstin) window.elementOverrides['preview-footer-gstin'] = { title: settings.gstin };
      if (settings.copyright) window.elementOverrides['preview-footer-copyright'] = { title: settings.copyright };
    } else if (cleanSec === 'contact-form' || cleanSec === 'map_contact') {
      if (settings.heading) window.elementOverrides['preview-section-sec_map_contact'] = { title: settings.heading };
      if (settings.store_address) window.elementOverrides['preview-contact-address'] = { description: settings.store_address };
    }

    // Trigger cross-tab timestamp update
    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}

    // 1. Synchronize into ThemeTemplateEngine
    fetch(`/api/seller/${storeId}/theme-template/section/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        page,
        sectionId: secId,
        settings,
        targetGroup: secId.includes('header') || secId.includes('announcement') ? 'header' : (secId.includes('footer') ? 'footer' : 'main')
      })
    }).catch(() => {});

    // 2. Synchronize into ThemeCustomizer settings (Liquid & JSON Generation) and persist to db.stores
    fetch(`/api/seller/${storeId}/theme-customizer/section-settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionId: secId,
        settings,
        blocks: [],
        overrides: window.elementOverrides,
        navMenuItems: window.headerNavMenuItems
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          window.dispatchEvent(new CustomEvent('theme-code-synced', { detail: data }));
          window.dispatchEvent(new CustomEvent('customizer-element-updated', { detail: { sectionId: secId, settings } }));
          if (typeof window.hydrateThemeTemplateCanvas === 'function') {
            window.hydrateThemeTemplateCanvas();
          }
          if (typeof window.hydrateStorefrontTheme === 'function') {
            window.hydrateStorefrontTheme();
          }
          if (!silent && window.sellerShowToast) {
            window.sellerShowToast(`✓ Section "${secId}" saved & applied to live storefront!`, 'check_circle');
          }
        }
      })
      .catch(err => console.warn('[VisualEditor] Section save error:', err));

    // Auto-disappear side component inspector menu while keeping customizer active
    if (autoDisappear) {
      window.closeComponentInspectorSidebar();
      window.isVisualEditorActive = true; // Never exit customizer mode
    }
  };

  window.saveAllCustomizerChanges = async function () {
    const storeId = window.getActiveStoreId();
    const saveBtn = document.getElementById('customizer-global-save-btn');
    const saveBtnText = document.getElementById('customizer-save-btn-text');

    if (saveBtnText) saveBtnText.textContent = 'Saving...';
    if (saveBtn) saveBtn.classList.add('opacity-75');

    // 1. Save currently active section from sidebar if one is open
    if (window.activeCustomizerSectionId) {
      window.saveSectionSettingsFromSidebar(window.activeCustomizerSectionId, true, false);
    }

    // 2. Bulk sync all cached section settings, element overrides, and menu items
    try {
      const res = await fetch(`/api/seller/${storeId}/theme-customizer/save-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionSettings: window.customizerSectionSettingsCache || {},
          baseSettings: window.customizerBaseSettings || {},
          elementOverrides: window.elementOverrides || {},
          navMenuItems: window.headerNavMenuItems || [],
          themeId: window.activeThemeId || window.currentThemeId || undefined
        })
      });
      const data = await res.json();
      if (data && data.success) {
        if (saveBtnText) saveBtnText.textContent = 'Saved ✓';
        if (saveBtn) {
          saveBtn.classList.remove('opacity-75');
          saveBtn.classList.add('bg-emerald-400');
          setTimeout(() => {
            if (saveBtnText) saveBtnText.textContent = 'Saved';
            saveBtn.classList.remove('bg-emerald-400');
          }, 2000);
        }
        if (typeof window.hydrateThemeTemplateCanvas === 'function') {
          window.hydrateThemeTemplateCanvas();
        }
        if (typeof window.hydrateStorefrontTheme === 'function') {
          window.hydrateStorefrontTheme();
        }
        if (window.sellerShowToast) {
          window.sellerShowToast('✓ All Theme Customizations Saved & Storefront Synced Live!', 'check_circle', 4000);
        }
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'SELLER_SHOW_TOAST', message: '✓ All Theme Customizations Saved & Storefront Synced Live!', status: 'success' }, '*');
          }
        } catch (e) {}
      } else {
        if (saveBtnText) saveBtnText.textContent = 'Save Rejected ✕';
        if (saveBtn) {
          saveBtn.classList.remove('opacity-75');
          saveBtn.classList.add('bg-rose-500');
          setTimeout(() => {
            if (saveBtnText) saveBtnText.textContent = 'Save Changes';
            saveBtn.classList.remove('bg-rose-500');
          }, 3000);
        }
        const errMsg = data?.error || data?.message || 'Server rejected changes';
        if (window.sellerShowToast) {
          window.sellerShowToast('✕ Failed to Save Theme Customizations: ' + errMsg, 'error', 5000);
        }
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'SELLER_SHOW_TOAST', message: '✕ Failed to Save: ' + errMsg, status: 'error' }, '*');
          }
        } catch (e) {}
      }
    } catch (err) {
      console.warn('[VisualEditor] Save all error:', err);
      if (saveBtnText) saveBtnText.textContent = 'Save Failed';
      if (window.sellerShowToast) {
        window.sellerShowToast('⚠️ Error saving theme customizations', 'error');
      }
    }
  };

  window.filterCustomizerSectionsTree = function (query) {
    const q = (query || '').toLowerCase().trim();
    document.querySelectorAll('#sidebar-sections-tree .group').forEach(item => {
      const text = item.innerText.toLowerCase();
      item.style.display = text.includes(q) ? '' : 'none';
    });
  };

  window.openAddSectionModal = function () {
    const modal = document.getElementById('theme-add-section-modal');
    if (modal) {
      modal.classList.remove('hidden');
      window.renderAddSectionCatalog();
    }
  };

  window.closeAddSectionModal = function () {
    const modal = document.getElementById('theme-add-section-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.renderAddSectionCatalog = function (filterQuery = '') {
    const grid = document.getElementById('add-section-catalog-grid');
    if (!grid) return;

    const q = filterQuery.toLowerCase().trim();
    let html = '';

    Object.entries(SECTION_GROUPS_CATALOG).forEach(([gKey, group]) => {
      const matched = group.sections.filter(s => !q || s.name.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q));
      if (matched.length === 0) return;

      html += `
        <div class="space-y-3">
          <div class="flex items-center gap-2 font-mono font-bold text-slate-700 dark:text-slate-300 uppercase text-xs">
            <span class="material-symbols-outlined text-emerald-500">${group.icon}</span>
            <span>${group.label}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${matched.map(s => `
              <div onclick="window.addSectionToStorefront('${s.id}')" class="p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-500/10 dark:bg-white/5 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 cursor-pointer transition-all space-y-1 group">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-500 text-base">${s.icon}</span>
                    <span class="font-bold text-slate-900 dark:text-white">${s.name}</span>
                  </div>
                  <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">+ Add</span>
                </div>
                <p class="text-slate-500 dark:text-slate-400 text-[11px] leading-snug">${s.desc}</p>
                <div class="text-[10px] font-mono text-slate-400">${s.file}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    });

    grid.innerHTML = html;
  };

  window.filterAddSectionCatalog = function (query) {
    window.renderAddSectionCatalog(query);
  };

  window.addSectionToStorefront = function (sectionId) {
    window.closeAddSectionModal();
    const cleanId = (sectionId || '').replace(/^sec_/, '');
    const storeId = window.getActiveStoreId();

    // 1. Ensure element exists in live DOM
    let el = document.getElementById(`preview-section-sec_${cleanId}`) ||
             document.getElementById(`preview-section-${cleanId}`) ||
             document.getElementById(`section-${cleanId}`) ||
             document.getElementById(cleanId);

    if (!el) {
      const footer = document.getElementById('preview-section-sec_footer') || document.querySelector('footer');
      const newSec = document.createElement('section');
      newSec.id = `preview-section-sec_${cleanId}`;
      newSec.className = 'py-12 px-4 sm:px-8 max-w-7xl mx-auto border-t border-slate-200 dark:border-white/10 my-6 transition-all';
      newSec.setAttribute('data-component-type', cleanId);
      newSec.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
            <div>
              <span class="text-[10px] font-mono uppercase tracking-widest text-emerald-500 font-bold block">Dynamic Section</span>
              <h2 class="text-xl font-bold font-display text-slate-900 dark:text-white capitalize">${cleanId.replace(/[-_]/g, ' ')}</h2>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-bold">LIVE PREVIEW</span>
          </div>
          <div class="p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-sm">
            <p>Customize this section using the properties sidebar on the left. Click "Save & Apply ⚡" to publish live.</p>
          </div>
        </div>
      `;
      if (footer && footer.parentNode) {
        footer.parentNode.insertBefore(newSec, footer);
      } else {
        document.body.appendChild(newSec);
      }
    } else {
      el.classList.remove('hidden');
      el.style.display = '';
    }

    // 2. Persist to backend database
    fetch(`/api/seller/${storeId}/theme-customizer/section`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        section: {
          id: `sec_${cleanId}`,
          type: cleanId,
          name: cleanId.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
          enabled: true
        }
      })
    }).catch(err => console.warn('[VisualEditor] Add section persist notice:', err));

    fetch(`/api/seller/${storeId}/theme-template/section/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sectionType: cleanId, targetGroup: 'main' })
    }).catch(() => {});

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}

    window.openComponentInspectorSidebar(sectionId);

    if (window.sellerShowToast) {
      window.sellerShowToast(`✓ Added section "${cleanId}" to storefront! Edit properties on the left.`, 'add_circle');
    }
  };

  window.toggleCurrentSectionVisibility = function () {
    const secId = window.activeCustomizerSectionId;
    if (!secId) return;

    const el = document.getElementById(`preview-section-sec_${secId}`) || document.getElementById(`section-${secId}`) || document.getElementById(secId);
    if (el) {
      const isHidden = el.classList.toggle('hidden');
      if (window.sellerShowToast) {
        window.sellerShowToast(`Section "${secId}" is now ${isHidden ? 'hidden' : 'visible'}`, 'visibility');
      }
    }
  };

  window.addBlockToCurrentSection = function (blockType) {
    const list = document.getElementById('sidebar-inspector-blocks-list');
    if (!list) return;

    const idx = list.children.length + 1;
    const card = document.createElement('div');
    card.className = 'p-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 animate-in zoom-in duration-200';
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-bold text-xs text-slate-900 dark:text-white">${blockType.toUpperCase()} #${idx}</span>
        <button type="button" onclick="this.parentElement.parentElement.remove()" class="text-rose-500 text-xs">✕</button>
      </div>
      <div>
        <label class="block text-[10px] font-mono text-slate-500 uppercase">HEADING</label>
        <input type="text" value="New ${blockType} Block" class="w-full px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
      </div>
    `;
    list.appendChild(card);

    if (window.sellerShowToast) {
      window.sellerShowToast(`+ Added ${blockType} block to section`, 'check');
    }
  };

  // =========================================================================
  // 11. SHOPIFY OS 2.0 CUSTOMIZER CONTROLS & LIVE ENGINE
  // =========================================================================

  // History stack for Undo / Redo
  window.customizerHistory = {
    past: [],
    future: []
  };

  // 1. Tab Switcher (Sections vs Theme Settings)
  window.switchCustomizerTab = function (tab) {
    const secContainer = document.getElementById('sidebar-sections-container');
    const setContainer = document.getElementById('sidebar-theme-settings-container');
    const secBtn = document.getElementById('customizer-tab-sections-btn');
    const setBtn = document.getElementById('customizer-tab-settings-btn');

    if (tab === 'sections') {
      if (secContainer) secContainer.classList.remove('hidden');
      if (setContainer) setContainer.classList.add('hidden');
      if (secBtn) {
        secBtn.className = 'flex-1 py-2.5 text-center border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-display flex items-center justify-center gap-1.5 cursor-pointer transition-all';
      }
      if (setBtn) {
        setBtn.className = 'flex-1 py-2.5 text-center border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all';
      }
    } else {
      if (secContainer) secContainer.classList.add('hidden');
      if (setContainer) setContainer.classList.remove('hidden');
      if (setBtn) {
        setBtn.className = 'flex-1 py-2.5 text-center border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-display flex items-center justify-center gap-1.5 cursor-pointer transition-all';
      }
      if (secBtn) {
        secBtn.className = 'flex-1 py-2.5 text-center border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all';
      }
      window.renderCustomizerThemeSettings();
    }
  };

  // 2. Comprehensive 18-Category Base & Layout Settings Renderer (Shopify Horizon Standard)
  window.toggleThemeSettingAccordion = function (accId) {
    const el = document.getElementById('acc-body-' + accId);
    const icon = document.getElementById('acc-icon-' + accId);
    if (!el) return;
    const isClosed = el.classList.contains('hidden');
    // Close other accordions for neatness
    document.querySelectorAll('[id^="acc-body-"]').forEach(b => {
      if (b.id !== 'acc-body-' + accId) b.classList.add('hidden');
    });
    document.querySelectorAll('[id^="acc-icon-"]').forEach(i => {
      if (i.id !== 'acc-icon-' + accId) i.textContent = 'expand_more';
    });
    if (isClosed) {
      el.classList.remove('hidden');
      if (icon) icon.textContent = 'expand_less';
    } else {
      el.classList.add('hidden');
      if (icon) icon.textContent = 'expand_more';
    }
  };

  window.filterThemeSettingsAccordions = function (query) {
    const q = (query || '').toLowerCase().trim();
    document.querySelectorAll('.theme-setting-accordion-card').forEach(card => {
      const txt = card.innerText.toLowerCase();
      card.style.display = txt.includes(q) ? '' : 'none';
    });
  };

  window.renderCustomizerThemeSettings = function () {
    const container = document.getElementById('sidebar-theme-settings-container');
    if (!container) return;

    const b = window.customizerBaseSettings || {};
    const c = b.colors || {};
    const t = b.typography || {};
    const l = b.layout || {};
    const a = b.animations || {};
    const bdg = b.badges || {};
    const btn = b.buttons || {};
    const crt = b.cart || {};
    const drw = b.drawers || {};
    const icn = b.icons || {};
    const inp = b.inputs || {};
    const pop = b.popovers || {};
    const prc = b.prices || {};
    const prd = b.product_cards || {};
    const src = b.search || {};
    const swt = b.swatches || {};
    const vrp = b.variant_pickers || {};
    const css = b.custom_css || {};
    const lgo = b.logo || {};

    function renderCard(id, icon, title, subtitle, contentHtml, isOpen = false) {
      return `
        <div class="theme-setting-accordion-card rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs overflow-hidden transition-all">
          <div onclick="window.toggleThemeSettingAccordion('${id}')" class="px-3.5 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-white/[0.05] select-none transition-colors">
            <div class="flex items-center gap-2.5 truncate">
              <span class="material-symbols-outlined text-emerald-500 text-base shrink-0">${icon}</span>
              <div class="truncate">
                <div class="text-xs font-bold text-slate-800 dark:text-white truncate">${title}</div>
                ${subtitle ? `<div class="text-[10px] text-slate-400 font-mono truncate">${subtitle}</div>` : ''}
              </div>
            </div>
            <span id="acc-icon-${id}" class="material-symbols-outlined text-slate-400 text-sm transition-transform shrink-0">${isOpen ? 'expand_less' : 'expand_more'}</span>
          </div>
          <div id="acc-body-${id}" class="${isOpen ? '' : 'hidden'} px-3.5 py-3 border-t border-slate-200/60 dark:border-white/10 space-y-3.5 bg-white dark:bg-slate-950/40 text-xs">
            ${contentHtml}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="space-y-3 pb-8">
        <!-- Quick Search Bar for Base Settings -->
        <div class="relative mb-2">
          <span class="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">search</span>
          <input type="text" oninput="window.filterThemeSettingsAccordions(this.value)" placeholder="Filter all 18 base setting categories..." class="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500">
        </div>

        <!-- 1. Logo & Favicon -->
        ${renderCard('logo', 'diamond', 'Logo & Favicon', 'Brand emblem, dimensions & browser icon', `
          <div class="space-y-2.5">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Store Logo Image URL</label>
              <div class="flex gap-2">
                <input type="text" id="base-logo-url" value="${lgo.logo_url || ''}" oninput="window.onThemeSettingLiveInput('logo', 'logo_url', this.value)" placeholder="https://... (or select asset)" class="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
                <button type="button" onclick="window.openStoreAssetsLibraryModal ? window.openStoreAssetsLibraryModal('all') : null" class="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold rounded-lg hover:bg-emerald-500/20 text-[10px]">Select</button>
              </div>
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Desktop Logo Width</label>
                <span id="base-logo-desktop-val" class="font-mono text-[10px] text-emerald-500 font-bold">${lgo.desktop_logo_width || 140}px</span>
              </div>
              <input type="range" min="50" max="300" step="5" value="${lgo.desktop_logo_width || 140}" oninput="document.getElementById('base-logo-desktop-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('logo', 'desktop_logo_width', this.value)" class="w-full accent-emerald-500">
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Mobile Logo Width</label>
                <span id="base-logo-mobile-val" class="font-mono text-[10px] text-emerald-500 font-bold">${lgo.mobile_logo_width || 100}px</span>
              </div>
              <input type="range" min="40" max="200" step="5" value="${lgo.mobile_logo_width || 100}" oninput="document.getElementById('base-logo-mobile-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('logo', 'mobile_logo_width', this.value)" class="w-full accent-emerald-500">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Favicon Image URL</label>
              <input type="text" value="${lgo.favicon_url || ''}" oninput="window.onThemeSettingLiveInput('logo', 'favicon_url', this.value)" placeholder="https://.../favicon.ico" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
            </div>
          </div>
        `, true)}

        <!-- 2. Colors & Schemes (Schemes 1-5) -->
        ${renderCard('colors', 'palette', 'Color Palette', 'Schemes 1–5, backgrounds, texts, buttons & borders', `
          <div class="space-y-3">
            <div class="p-2.5 rounded-xl bg-slate-100/60 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
              <div class="text-[10px] font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">Scheme 1 (Default Store)</div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Background</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme1_bg || '#ffffff'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_bg', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme1_bg || '#ffffff'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_bg', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Text</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme1_text || '#0f172a'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_text', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme1_text || '#0f172a'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_text', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Primary Button Fill</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme1_primary || '#059669'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_primary', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme1_primary || '#059669'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_primary', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Secondary Outline</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme1_secondary_outline || '#059669'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_secondary_outline', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme1_secondary_outline || '#059669'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme1_secondary_outline', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
              </div>
            </div>

            <div class="p-2.5 rounded-xl bg-slate-100/60 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
              <div class="text-[10px] font-mono font-bold uppercase text-amber-600 dark:text-amber-400">Scheme 3 (Festive Gold / Accent)</div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Accent Background</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme3_bg || '#fef3c7'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme3_bg', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme3_bg || '#fef3c7'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme3_bg', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
                <div>
                  <label class="block text-[10px] text-slate-500 mb-0.5">Festive Gold Accent</label>
                  <div class="flex items-center gap-1.5">
                    <input type="color" value="${c.scheme3_accent || '#d97706'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme3_accent', this.value)" class="w-6 h-6 rounded border-0 cursor-pointer">
                    <input type="text" value="${c.scheme3_accent || '#d97706'}" oninput="window.onThemeSettingLiveInput('colors', 'scheme3_accent', this.value)" class="flex-1 px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10">
                  </div>
                </div>
              </div>
            </div>
          </div>
        `)}

        <!-- 3. Typography -->
        ${renderCard('typography', 'text_fields', 'Typography', 'Headings, body font, font scale & weights', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Headings Font</label>
              <select onchange="window.onThemeSettingLiveInput('typography', 'headings_font', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${['Cinzel', 'Playfair Display', 'Inter', 'Montserrat', 'Poppins', 'Rozha One', 'Plus Jakarta Sans', 'Outfit'].map(f => `<option value="${f}" ${(t.headings_font || 'Cinzel') === f ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Headings Scale</label>
                <span id="base-typo-hscale-val" class="font-mono text-[10px] text-emerald-500 font-bold">${t.headings_scale || 100}%</span>
              </div>
              <input type="range" min="80" max="140" step="5" value="${t.headings_scale || 100}" oninput="document.getElementById('base-typo-hscale-val').textContent = this.value + '%'; window.onThemeSettingLiveInput('typography', 'headings_scale', this.value)" class="w-full accent-emerald-500">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Body Font</label>
              <select onchange="window.onThemeSettingLiveInput('typography', 'body_font', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${['Inter', 'Plus Jakarta Sans', 'Roboto', 'Open Sans', 'Outfit'].map(f => `<option value="${f}" ${(t.body_font || 'Inter') === f ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
            <label class="flex items-center gap-2 cursor-pointer pt-1">
              <input type="checkbox" ${t.headings_uppercase ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('typography', 'headings_uppercase', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Force uppercase headings</span>
            </label>
          </div>
        `)}

        <!-- 4. Page Layout -->
        ${renderCard('layout', 'dashboard', 'Page Layout', 'Max width, section vertical spacing & grid gaps', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Page Maximum Width</label>
              <select onchange="window.onThemeSettingLiveInput('layout', 'page_width', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${['1200px', '1320px', '1440px', '1600px', '100%'].map(w => `<option value="${w}" ${(l.page_width || '1440px') === w ? 'selected' : ''}>${w} ${w === '1440px' ? '(Standard)' : ''}</option>`).join('')}
              </select>
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Section Spacing</label>
                <span id="base-layout-spacing-val" class="font-mono text-[10px] text-emerald-500 font-bold">${l.section_spacing || '48px'}</span>
              </div>
              <input type="range" min="24" max="80" step="4" value="${parseInt(l.section_spacing || 48)}" oninput="document.getElementById('base-layout-spacing-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('layout', 'section_spacing', this.value + 'px')" class="w-full accent-emerald-500">
            </div>
          </div>
        `)}

        <!-- 5. Animations -->
        ${renderCard('animations', 'animation', 'Animations', 'Scroll reveal, image zoom & interactive hover', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Reveal Sections on Scroll</label>
              <select onchange="window.onThemeSettingLiveInput('animations', 'reveal_on_scroll', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'fade-up', label: 'Fade up (Smooth)' }, { value: 'zoom-in', label: 'Zoom in' }, { value: 'slide-in', label: 'Slide in' }, { value: 'none', label: 'None (Instant)' }].map(o => `<option value="${o.value}" ${(a.reveal_on_scroll || 'fade-up') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Hover Zoom on Product Cards</label>
              <select onchange="window.onThemeSettingLiveInput('animations', 'hover_zoom', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'zoom-in', label: 'Subtle Zoom (1.05x)' }, { value: 'tilt', label: '3D Tilt' }, { value: 'lift-glow', label: 'Lift & Glow' }, { value: 'none', label: 'None' }].map(o => `<option value="${o.value}" ${(a.hover_zoom || 'zoom-in') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <label class="flex items-center gap-2 cursor-pointer pt-1">
              <input type="checkbox" ${a.smooth_transitions !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('animations', 'smooth_transitions', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Enable smooth CSS transitions on all buttons</span>
            </label>
          </div>
        `)}

        <!-- 6. Badges -->
        ${renderCard('badges', 'verified', 'Badges', 'Placement, shape pill/sharp & sale badge color', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Corner Placement</label>
              <select onchange="window.onThemeSettingLiveInput('badges', 'corner_position', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'top-left', label: 'Top Left' }, { value: 'top-right', label: 'Top Right' }, { value: 'bottom-left', label: 'Bottom Left' }].map(o => `<option value="${o.value}" ${(bdg.corner_position || 'top-left') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Badge Shape</label>
              <select onchange="window.onThemeSettingLiveInput('badges', 'shape', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'rounded-full', label: 'Pill Capsule (rounded-full)' }, { value: 'rounded-lg', label: 'Smooth Rounded (rounded-lg)' }, { value: 'rounded-none', label: 'Sharp Minimal (rounded-none)' }].map(o => `<option value="${o.value}" ${(bdg.shape || 'rounded-full') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Sale Badge Color</label>
              <div class="flex items-center gap-2">
                <input type="color" value="${bdg.sale_badge_color || '#ef4444'}" oninput="window.onThemeSettingLiveInput('badges', 'sale_badge_color', this.value)" class="w-7 h-7 rounded border-0 cursor-pointer">
                <input type="text" value="${bdg.sale_badge_color || '#ef4444'}" oninput="window.onThemeSettingLiveInput('badges', 'sale_badge_color', this.value)" class="flex-1 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
              </div>
            </div>
          </div>
        `)}

        <!-- 7. Buttons & Sign-In Styles -->
        ${renderCard('buttons', 'smart_button', 'Buttons & Sign-In Styles', 'Primary, secondary, corner radius & sign-in style', `
          <div class="space-y-3">
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Button Corner Radius</label>
                <span id="base-btn-radius-val" class="font-mono text-[10px] text-emerald-500 font-bold">${btn.primary_radius || 12}px</span>
              </div>
              <input type="range" min="0" max="32" step="2" value="${btn.primary_radius || 12}" oninput="document.getElementById('base-btn-radius-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('buttons', 'primary_radius', this.value)" class="w-full accent-emerald-500">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Header Sign-In Button Style</label>
              <select onchange="window.onThemeSettingLiveInput('buttons', 'signin_button_style', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'pill_capsule', label: 'Pill Capsule (Sign In)' }, { value: 'solid_emerald', label: 'Solid Emerald Button' }, { value: 'outline_icon', label: 'Outline with Icon' }, { value: 'avatar_dropdown', label: 'Customer Avatar (Ananya D.)' }].map(o => `<option value="${o.value}" ${(btn.signin_button_style || 'pill_capsule') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Button Elevation Shadow</label>
              <select onchange="window.onThemeSettingLiveInput('buttons', 'primary_shadow', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'none', label: 'Flat (None)' }, { value: 'subtle', label: 'Subtle Shadow' }, { value: 'elevated', label: 'Elevated 3D' }, { value: 'glow', label: 'Emerald Glow' }].map(o => `<option value="${o.value}" ${(btn.primary_shadow || 'subtle') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
          </div>
        `)}

        <!-- 8. Cart Drawer -->
        ${renderCard('cart', 'shopping_bag', 'Cart Drawer', 'Drawer vs page, customer notes & shipping progress', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Cart Presentation</label>
              <select onchange="window.onThemeSettingLiveInput('cart', 'cart_type', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'drawer', label: 'Slide-out Drawer (Horizon Standard)' }, { value: 'modal', label: 'Centered Modal Dialog' }, { value: 'page', label: 'Dedicated Cart Page' }].map(o => `<option value="${o.value}" ${(crt.cart_type || 'drawer') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${crt.enable_cart_notes !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('cart', 'enable_cart_notes', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Enable buyer gift/special instructions notes</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${crt.free_shipping_progress !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('cart', 'free_shipping_progress', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Show free air shipping progress bar</span>
            </label>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Free Shipping Threshold (₹)</label>
              <input type="number" value="${crt.free_shipping_threshold || 499}" oninput="window.onThemeSettingLiveInput('cart', 'free_shipping_threshold', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
            </div>
          </div>
        `)}

        <!-- 9. Drawers & Modals -->
        ${renderCard('drawers', 'layers', 'Drawers & Overlays', 'Backdrop blur, corner radii & opacity', `
          <div class="space-y-3">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${drw.drawer_bg_blur !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('drawers', 'drawer_bg_blur', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Enable backdrop-blur glassmorphism</span>
            </label>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Drawer Corner Radius</label>
                <span id="base-drw-radius-val" class="font-mono text-[10px] text-emerald-500 font-bold">${drw.drawer_corner_radius || 16}px</span>
              </div>
              <input type="range" min="0" max="24" step="2" value="${drw.drawer_corner_radius || 16}" oninput="document.getElementById('base-drw-radius-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('drawers', 'drawer_corner_radius', this.value)" class="w-full accent-emerald-500">
            </div>
          </div>
        `)}

        <!-- 10. Icons -->
        ${renderCard('icons', 'token', 'Icons', 'Stroke width & presentation style', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Stroke Width</label>
              <select onchange="window.onThemeSettingLiveInput('icons', 'stroke_width', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'thin', label: 'Thin (1px)' }, { value: 'normal', label: 'Normal (1.5px)' }, { value: 'bold', label: 'Bold (2px)' }].map(o => `<option value="${o.value}" ${(icn.stroke_width || 'normal') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Icon Style</label>
              <select onchange="window.onThemeSettingLiveInput('icons', 'icon_style', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'outline', label: 'Outline' }, { value: 'solid', label: 'Solid Filled' }, { value: 'duotone', label: 'Duo-Tone' }].map(o => `<option value="${o.value}" ${(icn.icon_style || 'outline') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
          </div>
        `)}

        <!-- 11. Input Fields -->
        ${renderCard('inputs', 'input', 'Input Fields', 'Background style, border radius & focus ring', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Background Style</label>
              <select onchange="window.onThemeSettingLiveInput('inputs', 'bg_style', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'solid', label: 'Solid Clean' }, { value: 'muted', label: 'Muted Soft Gray' }, { value: 'transparent', label: 'Transparent Bordered' }].map(o => `<option value="${o.value}" ${(inp.bg_style || 'solid') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Input Border Radius</label>
                <span id="base-inp-radius-val" class="font-mono text-[10px] text-emerald-500 font-bold">${inp.border_radius || 10}px</span>
              </div>
              <input type="range" min="0" max="16" step="2" value="${inp.border_radius || 10}" oninput="document.getElementById('base-inp-radius-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('inputs', 'border_radius', this.value)" class="w-full accent-emerald-500">
            </div>
          </div>
        `)}

        <!-- 12. Popovers & Modals -->
        ${renderCard('popovers', 'open_in_new', 'Popovers & Modals', 'Radius, elevation & close button', `
          <div class="space-y-3">
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Modal Corner Radius</label>
                <span id="base-pop-radius-val" class="font-mono text-[10px] text-emerald-500 font-bold">${pop.corner_radius || 16}px</span>
              </div>
              <input type="range" min="8" max="28" step="2" value="${pop.corner_radius || 16}" oninput="document.getElementById('base-pop-radius-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('popovers', 'corner_radius', this.value)" class="w-full accent-emerald-500">
            </div>
          </div>
        `)}

        <!-- 13. Prices Formatting -->
        ${renderCard('prices', 'payments', 'Prices Formatting', 'Currency symbols, trailing zeros & discounts', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Currency Symbol Display</label>
              <select onchange="window.onThemeSettingLiveInput('prices', 'currency_format', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'INR ₹', label: 'INR ₹ (Official Reserve Bank format)' }, { value: '₹', label: '₹ (Symbol Only)' }, { value: 'Rs.', label: 'Rs. (Traditional)' }].map(o => `<option value="${o.value}" ${(prc.currency_format || 'INR ₹') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Trailing Zeros (.00)</label>
              <select onchange="window.onThemeSettingLiveInput('prices', 'trailing_zeros', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'hide', label: 'Hide Decimals (₹1,299)' }, { value: 'show', label: 'Show Decimals (₹1,299.00)' }].map(o => `<option value="${o.value}" ${(prc.trailing_zeros || 'hide') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${prc.show_sale_price_first !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('prices', 'show_sale_price_first', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Show sale discounted price before strike-through MRP</span>
            </label>
          </div>
        `)}

        <!-- 14. Product Cards -->
        ${renderCard('product_cards', 'inventory_2', 'Product Cards', 'Frame style, quick add, vendor & rating tags', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Card Frame Style</label>
              <select onchange="window.onThemeSettingLiveInput('product_cards', 'card_frame_style', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'bordered', label: 'Bordered (Crisp Subtle Line)' }, { value: 'flush', label: 'Flush (Borderless Minimal)' }, { value: 'elevated', label: 'Elevated (Floating Shadow)' }, { value: 'sovereign_dark', label: 'Sovereign Dark Luxury' }].map(o => `<option value="${o.value}" ${(prd.card_frame_style || 'bordered') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Quick Add Button Display</label>
              <select onchange="window.onThemeSettingLiveInput('product_cards', 'quick_add_button', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'hover_only', label: 'Slide up on Hover' }, { value: 'always_visible', label: 'Always Visible' }, { value: 'mobile_sticky_strip', label: 'Mobile Sticky Strip' }, { value: 'hidden', label: 'Hidden (Detail view only)' }].map(o => `<option value="${o.value}" ${(prd.quick_add_button || 'hover_only') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Card Corner Radius</label>
                <span id="base-prd-radius-val" class="font-mono text-[10px] text-emerald-500 font-bold">${prd.corner_radius || 16}px</span>
              </div>
              <input type="range" min="0" max="24" step="2" value="${prd.corner_radius || 16}" oninput="document.getElementById('base-prd-radius-val').textContent = this.value + 'px'; window.onThemeSettingLiveInput('product_cards', 'corner_radius', this.value)" class="w-full accent-emerald-500">
            </div>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${prd.show_vendor !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('product_cards', 'show_vendor', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Show artisan guild / vendor badge</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${prd.show_rating !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('product_cards', 'show_rating', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Show star ratings & verified review count</span>
            </label>
          </div>
        `)}

        <!-- 15. Search -->
        ${renderCard('search', 'search', 'Search', 'Predictive search, drawer & placeholder', `
          <div class="space-y-3">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" ${src.predictive_search !== false ? 'checked' : ''} onchange="window.onThemeSettingLiveInput('search', 'predictive_search', this.checked)" class="accent-emerald-500 rounded">
              <span class="text-xs text-slate-700 dark:text-slate-300">Enable predictive live product search</span>
            </label>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Search Bar Placeholder</label>
              <input type="text" value="${src.placeholder_text || 'Search 18 SKUs...'}" oninput="window.onThemeSettingLiveInput('search', 'placeholder_text', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
            </div>
          </div>
        `)}

        <!-- 16. Swatches -->
        ${renderCard('swatches', 'palette', 'Swatches', 'Thumbnail variants & 34px size standard', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Swatch Type</label>
              <select onchange="window.onThemeSettingLiveInput('swatches', 'swatch_type', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'variant_images', label: 'Variant Thumbnail Images (Horizon)' }, { value: 'color_circles', label: 'Color Swatch Circles' }, { value: 'text_pills', label: 'Text Pills' }].map(o => `<option value="${o.value}" ${(swt.swatch_type || 'variant_images') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Swatch Size</label>
              <select onchange="window.onThemeSettingLiveInput('swatches', 'swatch_size', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
                ${[{ value: '24px', label: '24px (Compact)' }, { value: '34px', label: '34px (Shopify Horizon Standard)' }, { value: '42px', label: '42px (Prominent)' }].map(o => `<option value="${o.value}" ${(swt.swatch_size || '34px') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
          </div>
        `)}

        <!-- 17. Variant Pickers -->
        ${renderCard('variant_pickers', 'tune', 'Variant Pickers', 'Selector style & low-stock badge threshold', `
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Selector Style</label>
              <select onchange="window.onThemeSettingLiveInput('variant_pickers', 'selector_style', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                ${[{ value: 'pill_buttons', label: 'Pill Buttons' }, { value: 'dropdown_select', label: 'Dropdown Select Box' }, { value: 'swatch_grid', label: 'Visual Swatch Grid' }].map(o => `<option value="${o.value}" ${(vrp.selector_style || 'pill_buttons') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Urgent Low Stock Threshold</label>
              <input type="number" value="${vrp.low_stock_threshold || 5}" oninput="window.onThemeSettingLiveInput('variant_pickers', 'low_stock_threshold', this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono">
            </div>
          </div>
        `)}

        <!-- 18. Custom CSS (Live) -->
        ${renderCard('custom_css', 'css', 'Custom CSS (Live)', 'Direct storefront stylesheet injection', `
          <div class="space-y-2">
            <textarea id="theme-setting-custom-css" rows="5" oninput="window.onThemeSettingLiveInput('custom_css', 'css', this.value)" placeholder="/* Enter custom CSS rules to apply immediately across your storefront */" class="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 font-mono text-[11px] text-slate-900 dark:text-emerald-400 border border-slate-200 dark:border-white/10 focus:ring-1 focus:ring-emerald-500">${css.css || ''}</textarea>
          </div>
        `)}
      </div>
    `;
  };

  // 3. Global Theme Setting Live Synchronizer
  window.onThemeSettingLiveInput = function (group, key, val) {
    window.customizerBaseSettings = window.customizerBaseSettings || {};
    window.customizerBaseSettings[group] = window.customizerBaseSettings[group] || {};
    window.customizerBaseSettings[group][key] = val;

    if (group === 'colors') {
      if (key === 'scheme1_primary') {
        document.documentElement.style.setProperty('--color-primary', val);
        document.documentElement.style.setProperty('--theme-primary', val);
        document.documentElement.style.setProperty('--primary', val);
      } else if (key === 'scheme1_secondary_outline') {
        document.documentElement.style.setProperty('--color-secondary', val);
        document.documentElement.style.setProperty('--theme-secondary', val);
      } else if (key === 'scheme3_accent') {
        document.documentElement.style.setProperty('--color-tertiary', val);
        document.documentElement.style.setProperty('--color-accent', val);
      }
    } else if (group === 'typography') {
      if (key === 'headings_font') {
        document.documentElement.style.setProperty('--font-display', `'${val}', serif, sans-serif`);
        document.documentElement.style.setProperty('--font-heading', `'${val}', serif`);
        const fontId = `gfont-${val.replace(/\s+/g, '-')}`;
        if (!document.getElementById(fontId)) {
          const link = document.createElement('link');
          link.id = fontId;
          link.rel = 'stylesheet';
          link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(val)}:wght@400;600;700;800&display=swap`;
          document.head.appendChild(link);
        }
      } else if (key === 'body_font') {
        document.documentElement.style.setProperty('--font-body', `'${val}', sans-serif`);
      } else if (key === 'headings_scale') {
        document.documentElement.style.setProperty('--headings-scale', `${Number(val) / 100}`);
      } else if (key === 'headings_uppercase') {
        document.querySelectorAll('h1, h2, h3, #preview-hero-title').forEach(h => {
          h.style.textTransform = val ? 'uppercase' : 'none';
        });
      }
    } else if (group === 'layout') {
      if (key === 'page_width') {
        const containers = document.querySelectorAll('.max-w-\\[1440px\\], .max-w-7xl, main');
        containers.forEach(c => { if (c && val !== '100%') c.style.maxWidth = val; });
      }
    } else if (group === 'buttons') {
      if (key === 'primary_radius') {
        document.documentElement.style.setProperty('--radius-btn', `${val}px`);
        document.querySelectorAll('button:not([class*="rounded-full"]), a.rounded, input.rounded').forEach(b => {
          b.style.borderRadius = `${val}px`;
        });
      } else if (key === 'signin_button_style') {
        const signinBtn = document.getElementById('storefront-signin-btn');
        const custProfile = document.getElementById('customer-profile-container');
        if (signinBtn) {
          if (val === 'avatar_dropdown') {
            signinBtn.classList.add('hidden');
            if (custProfile) custProfile.classList.remove('hidden');
          } else {
            signinBtn.classList.remove('hidden');
            signinBtn.style.display = 'inline-flex';
            if (custProfile) custProfile.classList.add('hidden');
            if (val === 'pill_capsule') {
              signinBtn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-primary bg-primary/10 border border-primary/30 hover:bg-primary/20 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm';
            } else if (val === 'solid_emerald') {
              signinBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm';
            }
          }
        }
      }
    } else if (group === 'badges') {
      if (key === 'shape') {
        document.querySelectorAll('.badge, span[class*="rounded-"]').forEach(b => {
          if (val === 'rounded-full') {
            b.classList.remove('rounded-none', 'rounded-lg');
            b.classList.add('rounded-full');
          } else if (val === 'rounded-none') {
            b.classList.remove('rounded-full', 'rounded-lg');
            b.classList.add('rounded-none');
          } else if (val === 'rounded-lg') {
            b.classList.remove('rounded-full', 'rounded-none');
            b.classList.add('rounded-lg');
          }
        });
      } else if (key === 'sale_badge_color') {
        document.querySelectorAll('#showcase span[class*="bg-amber"]').forEach(sb => {
          sb.style.backgroundColor = `${val}22`;
          sb.style.color = val;
          sb.style.borderColor = `${val}55`;
        });
      }
    } else if (group === 'product_cards') {
      if (key === 'card_frame_style') {
        document.querySelectorAll('#showcase .group.relative, #showcase .product-card').forEach(card => {
          if (val === 'bordered') {
            card.classList.add('border', 'border-slate-200', 'dark:border-white/10');
            card.classList.remove('shadow-xl');
          } else if (val === 'flush') {
            card.classList.remove('border', 'shadow-xl');
          } else if (val === 'elevated') {
            card.classList.add('shadow-xl');
          }
        });
      } else if (key === 'corner_radius') {
        document.querySelectorAll('#showcase .group.relative, #showcase .product-card').forEach(card => {
          card.style.borderRadius = `${val}px`;
        });
      }
    } else if (group === 'prices') {
      if (key === 'currency_format') {
        const currLabel = document.getElementById('header-currency-label');
        if (currLabel) currLabel.textContent = val;
      }
    } else if (group === 'search') {
      if (key === 'placeholder_text') {
        const inp = document.getElementById('storefront-search-input');
        if (inp) inp.placeholder = val;
      }
    } else if (group === 'custom_css') {
      let styleEl = document.getElementById('shopify-theme-custom-css');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'shopify-theme-custom-css';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = val;
    }

    const saveBtnText = document.getElementById('customizer-save-btn-text');
    if (saveBtnText) saveBtnText.textContent = 'Save *';
  };

  // 4. Section & Element Live Input Synchronizer (Zero-Latency Canvas Update)
  
  window.renderOfficialSocialBrandSvgs = function (ig, fb, yt, x, wa, pin) {
    const waClean = String(wa || '+91 98223 99887').replace(/[^0-9]/g, '');
    return `
      <a href="https://wa.me/${waClean}" target="_blank" rel="noopener" title="Official WhatsApp" class="w-8 h-8 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-500 flex items-center justify-center transition-all cursor-pointer shadow-sm">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm.01 1.67c2.2 0 4.26.86 5.82 2.42a8.17 8.17 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24zm4.52 11.64c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.41-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08 0 1.23.89 2.41 1.02 2.58.13.17 1.76 2.69 4.27 3.77.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.23-.17-.48-.29z"/></svg>
      </a>
      <a href="${ig || 'https://instagram.com/artisancrafts'}" target="_blank" rel="noopener" title="Official Instagram" class="w-8 h-8 rounded-xl bg-pink-500/15 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-pink-500 hover:to-purple-600 hover:text-white text-pink-500 flex items-center justify-center transition-all cursor-pointer shadow-sm">
        <svg class="w-4 h-4" viewBox="0 0 24 24"><defs><linearGradient id="ig-ve-grad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#fdf497"/><stop offset="5%" stop-color="#fdf497"/><stop offset="45%" stop-color="#fd5949"/><stop offset="60%" stop-color="#d6249f"/><stop offset="90%" stop-color="#285AEB"/></linearGradient></defs><path fill="url(#ig-ve-grad)" d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
      </a>
      <a href="${fb || 'https://facebook.com/artisancrafts'}" target="_blank" rel="noopener" title="Official Facebook" class="w-8 h-8 rounded-xl bg-blue-500/15 hover:bg-blue-600 hover:text-white text-blue-600 flex items-center justify-center transition-all cursor-pointer shadow-sm">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
      </a>
      <a href="${yt || 'https://youtube.com/@artisancrafts'}" target="_blank" rel="noopener" title="Official YouTube" class="w-8 h-8 rounded-xl bg-red-500/15 hover:bg-red-600 hover:text-white text-red-600 flex items-center justify-center transition-all cursor-pointer shadow-sm">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
      </a>
      <a href="${x || 'https://x.com/artisancrafts'}" target="_blank" rel="noopener" title="Official X" class="w-8 h-8 rounded-xl bg-slate-500/15 hover:bg-black hover:text-white text-slate-800 dark:text-slate-200 flex items-center justify-center transition-all cursor-pointer shadow-sm">
        <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
      </a>
    `;
  };

  window.onCustomizerLiveInput = function (sectionId, propId, val, isUndoRedo = false) {
    const cleanSecId = (sectionId || window.activeCustomizerSectionId || 'image-banner').replace(/^sec_/, '');

    // Track for Undo/Redo if not currently undoing
    if (!isUndoRedo) {
      window.customizerHistory.past.push({
        sectionId: cleanSecId,
        propId,
        oldVal: window.customizerSectionSettingsCache[cleanSecId]?.[propId],
        newVal: val
      });
      window.customizerHistory.future = [];
    }

    // Cache local setting
    window.customizerSectionSettingsCache[cleanSecId] = window.customizerSectionSettingsCache[cleanSecId] || {};
    window.customizerSectionSettingsCache[cleanSecId][propId] = val;

    // Direct Live DOM Updates

    // Currency & Translator Live Updates
    if (propId === 'show_currency' || propId === 'show_country') {
      const isVis = Boolean(val);
      const rBtn = document.getElementById('region-btn');
      if (rBtn) rBtn.style.display = isVis ? 'flex' : 'none';
    } else if (propId === 'default_currency') {
      const cLabel = document.getElementById('header-currency-label');
      if (cLabel) cLabel.textContent = val;
    } else if (propId === 'currency_display_format') {
      const cLabel = document.getElementById('header-currency-label');
      if (cLabel) {
        if (val === 'symbol') cLabel.textContent = '₹';
        else if (val === 'code') cLabel.textContent = 'INR';
        else cLabel.textContent = 'INR ₹';
      }
    } else if (propId === 'show_language') {
      const isVis = Boolean(val);
      const lBtn = document.getElementById('lang-btn');
      if (lBtn) lBtn.style.display = isVis ? 'flex' : 'none';
    } else if (propId === 'default_language') {
      const lLabel = document.getElementById('header-lang-label');
      if (lLabel) lLabel.textContent = val;
    } else if (propId === 'show_wishlist') {
      const wBtn = document.getElementById('storefront-wishlist-btn');
      if (wBtn) wBtn.style.display = Boolean(val) ? 'flex' : 'none';
    } else if (propId === 'show_timer') {
      const timerEl = document.querySelector('#preview-section-sec_announcement [class*="font-mono"], #announcement-timer');
      if (timerEl) timerEl.style.display = Boolean(val) ? 'inline-flex' : 'none';
    } else if (propId === 'show_close') {
      const closeBtn = document.querySelector('#preview-section-sec_announcement button');
      if (closeBtn) closeBtn.style.display = Boolean(val) ? 'flex' : 'none';
    } else if (propId === 'show_sku_count') {
      document.querySelectorAll('#preview-section-sec_categories span[class*="text-[10px]"]').forEach(el => {
        el.style.display = Boolean(val) ? 'inline-block' : 'none';
      });
    }

    // Product Card Styling & Formatting Live Updates
    else if (propId === 'card_style') {
      document.querySelectorAll('#preview-section-sec_showcase article, .sovereign-product-card').forEach(card => {
        card.classList.remove('border-amber-400/60', 'shadow-[0_0_15px_rgba(245,158,11,0.25)]', 'shadow-xl', 'backdrop-blur-md', 'bg-white/10', 'border-transparent');
        if (val === 'festive_gold') {
          card.classList.add('border-amber-400/60', 'shadow-[0_0_15px_rgba(245,158,11,0.25)]');
        } else if (val === 'elevated_modern') {
          card.classList.add('shadow-xl', 'border-outline-variant/60');
        } else if (val === 'glassmorphic') {
          card.classList.add('backdrop-blur-md', 'bg-white/10', 'border-white/20');
        } else if (val === 'flush_borderless') {
          card.classList.add('border-transparent', 'shadow-none');
        }
      });
    } else if (propId === 'card_corner_radius') {
      document.querySelectorAll('#preview-section-sec_showcase article, .sovereign-product-card').forEach(card => {
        card.classList.remove('rounded-none', 'rounded-lg', 'rounded-2xl', 'rounded-3xl');
        card.classList.add(val);
      });
    } else if (propId === 'image_ratio') {
      document.querySelectorAll('#preview-section-sec_showcase article a, .sovereign-product-card a').forEach(frame => {
        frame.classList.remove('aspect-square', 'aspect-[3/4]', 'aspect-[4/3]', 'aspect-[16/9]');
        frame.classList.add(val);
      });
    } else if (propId === 'image_fit') {
      document.querySelectorAll('#preview-section-sec_showcase article img, .sovereign-product-card img').forEach(img => {
        img.classList.remove('object-cover', 'object-contain');
        img.classList.add(val);
      });
    } else if (propId === 'show_stars') {
      document.querySelectorAll('#preview-section-sec_showcase [class*="text-amber-400"]').forEach(el => {
        el.style.display = Boolean(val) ? 'flex' : 'none';
      });
    } else if (propId === 'show_vendor' || propId === 'show_provenance') {
      document.querySelectorAll('#preview-section-sec_showcase [class*="uppercase tracking-wider"], #preview-hero-provenance').forEach(el => {
        el.style.display = Boolean(val) ? 'inline-block' : 'none';
      });
    } else if (propId === 'show_discount_badge') {
      document.querySelectorAll('#preview-section-sec_showcase span[class*="text-amber-400 font-bold"], #preview-section-sec_showcase span:contains("OFF")').forEach(el => {
        el.style.display = Boolean(val) ? 'inline-block' : 'none';
      });
    } else if (propId === 'show_mrp') {
      document.querySelectorAll('#preview-section-sec_showcase .line-through').forEach(el => {
        el.style.display = Boolean(val) ? 'inline-block' : 'none';
      });
    } else if (propId === 'show_view_all') {
      const viewAllEl = document.querySelector('#preview-section-sec_showcase-view-all') || document.querySelector('a[href*="/catalog"]:contains("View All")');
      if (viewAllEl) viewAllEl.style.display = Boolean(val) ? 'inline-flex' : 'none';
    }

    // Customer Authentication Canvas Live Updates
    else if (propId === 'show_phone_otp') {
      const otpGroup = document.getElementById('cust-canvas-phone-otp-group');
      if (otpGroup) otpGroup.classList.toggle('hidden', !Boolean(val));
    } else if (propId === 'terms_checkbox') {
      const termsBox = document.getElementById('cust-canvas-terms-container');
      if (termsBox) termsBox.classList.toggle('hidden', !Boolean(val));
    } else if (propId === 'terms_text') {
      const termsLabel = document.getElementById('cust-canvas-terms-label');
      if (termsLabel) termsLabel.textContent = val;
    } else if (propId === 'title' && (cleanSecId.includes('login') || cleanSecId.includes('register') || cleanSecId.includes('customer'))) {
      const authTitle = document.getElementById('cust-auth-canvas-title');
      if (authTitle) authTitle.textContent = val;
    } else if (propId === 'subtitle' && (cleanSecId.includes('login') || cleanSecId.includes('register') || cleanSecId.includes('customer'))) {
      const authSub = document.getElementById('cust-auth-canvas-subtitle');
      if (authSub) authSub.textContent = val;
    }

    if (propId === 'image_1' || propId === 'image' || propId === 'cover_image' || propId === 'main_image') {
      const heroImg = document.getElementById('preview-hero-img') || document.querySelector(`#preview-section-sec_${cleanSecId} img`);
      if (heroImg && val) heroImg.src = val;
    } else if (propId === 'image_overlay_opacity') {
      const overlay = document.querySelector(`#preview-section-sec_${cleanSecId} .hero-overlay`) || document.querySelector('#preview-section-sec_hero .absolute.inset-0.bg-gradient-to-t');
      if (overlay) overlay.style.opacity = (Number(val) / 100).toString();
    } else if (propId === 'heading' || propId === 'title' || propId === 'slide_heading' || propId === 'brand_title') {
      if (cleanSecId === 'header' || propId === 'brand_title') {
        const brandNames = document.querySelectorAll('#store-brand-name, #store-brand-title, #preview-bar-store-name, #preview-footer-brand-title, #preview-section-sec_header .font-display');
        brandNames.forEach(b => { if (b) b.textContent = val; });
        document.title = `${val} | Indian Heritage & GI Certified E-Commerce`;
      } else {
        const titleEl = document.getElementById('preview-hero-title') || document.querySelector(`#preview-section-sec_${cleanSecId} h1, #preview-section-sec_${cleanSecId} h2, #preview-section-sec_${cleanSecId} h4`);
        if (titleEl) titleEl.textContent = val;
      }
    } else if (propId === 'text' || propId === 'subheading' || propId === 'description') {
      if (cleanSecId === 'announcement' || cleanSecId === 'announcement-bar') {
        const annText = document.getElementById('announcement-text') || document.querySelector('#preview-section-sec_announcement div > span:nth-child(2)');
        if (annText) annText.textContent = val;
      } else {
        const descEl = document.getElementById('preview-hero-desc') || document.querySelector(`#preview-section-sec_${cleanSecId} p`);
        if (descEl) descEl.textContent = val;
      }
    } else if (propId === 'code_text') {
      const tagEl = document.getElementById('announcement-tag') || document.querySelector('#preview-section-sec_announcement span.font-mono');
      if (tagEl) tagEl.textContent = val;
    } else if (propId === 'bg_color' || propId === 'background_color') {
      const secEl = document.getElementById(`preview-section-sec_${cleanSecId}`) || document.getElementById(cleanSecId);
      if (secEl) secEl.style.backgroundColor = val;
    } else if (propId === 'fg_color' || propId === 'text_color') {
      const secEl = document.getElementById(`preview-section-sec_${cleanSecId}`) || document.getElementById(cleanSecId);
      if (secEl) {
        secEl.style.color = val;
        secEl.querySelectorAll('a, p, span, h1, h2, h3, h4').forEach(child => {
          child.style.color = val;
        });
      }
    } else if (propId === 'button_label_1' || propId === 'cta_text' || propId === 'button_label') {
      const btn = document.getElementById('preview-hero-cta1') || document.querySelector(`#preview-section-sec_${cleanSecId} a, #preview-section-sec_${cleanSecId} button`);
      if (btn) {
        const span = btn.querySelector('span');
        if (span) span.textContent = val;
        else btn.textContent = val;
      }
    } else if (propId === 'button_link' || propId === 'button_link_1') {
      const btn = document.getElementById('preview-hero-cta1') || document.querySelector(`#preview-section-sec_${cleanSecId} a`);
      if (btn) btn.setAttribute('href', val);
    } else if (propId === 'button_label_2') {
      const btn = document.getElementById('preview-hero-cta2');
      if (btn) btn.textContent = val;
    } else if (propId === 'button_link_2') {
      const btn = document.getElementById('preview-hero-cta2');
      if (btn) btn.setAttribute('href', val);
    } else if (propId === 'slide_badge') {
      const badge = document.getElementById('preview-hero-badge');
      if (badge) badge.textContent = val;
    } else if (propId === 'slide_height') {
      const heroSec = document.getElementById('preview-section-sec_hero');
      if (heroSec) {
        if (val === 'small') heroSec.style.minHeight = '320px';
        else if (val === 'medium') heroSec.style.minHeight = '420px';
        else if (val === 'large') heroSec.style.minHeight = '560px';
        else if (val === 'custom') heroSec.style.minHeight = '85vh';
        else heroSec.style.minHeight = '360px';
      }
    } else if (propId === 'logo_url') {
      const logoImg = document.getElementById('store-brand-logo-img');
      const fallback = document.getElementById('store-brand-logo-fallback');
      if (logoImg && val) {
        logoImg.src = val;
        logoImg.classList.remove('hidden');
        if (fallback) fallback.classList.add('hidden');
      } else if (fallback && !val) {
        fallback.classList.remove('hidden');
        if (logoImg) logoImg.classList.add('hidden');
      }
      const logos = document.querySelectorAll('#store-brand-logo, #store-brand-logo-img, .preview-header-logo, #preview-section-sec_header img');
      logos.forEach(logo => {
        if (logo && val) logo.src = val;
      });
    } else if (propId === 'logo_height') {
      const logos = document.querySelectorAll('#store-brand-logo, #store-brand-logo-img, .preview-header-logo, #preview-section-sec_header img, #preview-section-sec_header .w-10.h-10');
      logos.forEach(logo => {
        if (logo) {
          logo.style.height = `${val}px`;
          logo.style.maxHeight = `${val}px`;
        }
      });
    } else if (propId === 'logo_position') {
      const headerEl = document.getElementById('preview-section-sec_header');
      if (headerEl) {
        if (val === 'center') headerEl.style.justifyContent = 'space-around';
        else if (val === 'right') headerEl.style.flexDirection = 'row-reverse';
        else {
          headerEl.style.justifyContent = 'space-between';
          headerEl.style.flexDirection = 'row';
        }
      }
    } else if (propId === 'enable_sticky_header') {
      const headerEl = document.getElementById('preview-section-sec_header');
      if (headerEl) {
        if (val === 'always' || val === 'on_scroll_up') {
          headerEl.classList.add('sticky', 'top-2', 'z-40');
        } else {
          headerEl.classList.remove('sticky', 'top-2', 'z-40');
        }
      }
    } else if (propId === 'transparent_header') {
      const headerEl = document.getElementById('preview-section-sec_header');
      if (headerEl) {
        if (val === true || val === 'true') {
          headerEl.style.backgroundColor = 'transparent';
          headerEl.style.boxShadow = 'none';
          headerEl.style.border = '1px solid rgba(255,255,255,0.15)';
        } else {
          headerEl.style.backgroundColor = '';
          headerEl.style.boxShadow = '';
          headerEl.style.border = '';
        }
      }
    } else if (propId === 'show_search') {
      const searchBox = document.querySelector('#preview-section-sec_header .hidden.xl\\:flex.items-center.relative') || document.getElementById('storefront-search-input')?.parentElement || document.getElementById('preview-header-search');
      if (searchBox) searchBox.style.display = (val === false || val === 'false') ? 'none' : 'flex';
    } else if (propId === 'show_country') {
      const isVis = val === true || val === 'true';
      const rBtn = document.getElementById('region-btn');
      const lBtn = document.getElementById('lang-btn');
      if (rBtn) rBtn.style.display = isVis ? 'flex' : 'none';
      if (lBtn) lBtn.style.display = isVis ? 'flex' : 'none';
    } else if (propId === 'cart_bubble_color') {
      const cartBadge = document.querySelector('#preview-section-sec_header button') || document.getElementById('store-cart-count');
      if (cartBadge) cartBadge.style.backgroundColor = val;
    } else if (propId === 'brand_story') {
      const story = document.getElementById('preview-footer-brand-story') || document.querySelector('#preview-section-sec_footer p');
      if (story) story.textContent = val;
    } else if (propId === 'gstin') {
      const gstinEl = document.getElementById('preview-footer-gstin') || document.querySelector('#preview-section-sec_footer .gstin-badge') || document.querySelector('#preview-section-sec_footer .pt-4.border-t span:last-child');
      if (gstinEl) gstinEl.textContent = val.startsWith('GSTIN') || val.startsWith('Registered') ? val : `Registered GI Cluster • GSTIN: ${val}`;
    } else if (propId === 'copyright') {
      const copyEl = document.getElementById('preview-footer-copyright') || document.querySelector('#preview-section-sec_footer .pt-4.border-t span:first-child');
      if (copyEl) copyEl.textContent = val;
    } else if (propId.startsWith('social_')) {
      const footerSocials = document.querySelector('#preview-section-sec_footer .flex.items-center.gap-2.pt-1');
      if (footerSocials) {
        const ig = (propId === 'social_instagram' ? val : (window.customizerSectionSettingsCache['footer']?.['social_instagram'] || 'https://instagram.com'));
        const fb = (propId === 'social_facebook' ? val : (window.customizerSectionSettingsCache['footer']?.['social_facebook'] || 'https://facebook.com'));
        const yt = (propId === 'social_youtube' ? val : (window.customizerSectionSettingsCache['footer']?.['social_youtube'] || 'https://youtube.com'));
        const tw = (propId === 'social_twitter' ? val : (window.customizerSectionSettingsCache['footer']?.['social_twitter'] || 'https://x.com'));
        const wa = (propId === 'social_whatsapp' ? val : (window.customizerSectionSettingsCache['footer']?.['social_whatsapp'] || '+91 9876543210'));
        footerSocials.innerHTML = window.renderOfficialSocialBrandSvgs(ig, fb, yt, tw, wa);
      }
    } else if (propId === 'submit_button_label') {
      const submitBtn = document.querySelector('#preview-contact-form button[type="submit"]') || document.querySelector('#preview-section-sec_map_contact button[type="submit"]');
      if (submitBtn) submitBtn.textContent = val;
    } else if (propId === 'show_phone') {
      const phoneInput = document.querySelector('#preview-contact-form input[placeholder*="Mobile"]');
      if (phoneInput) phoneInput.style.display = (val === false || val === 'false') ? 'none' : 'block';
    } else if (propId === 'show_subject') {
      let subjectInput = document.getElementById('preview-contact-subject');
      if (!subjectInput && (val === true || val === 'true')) {
        const form = document.getElementById('preview-contact-form');
        if (form) {
          subjectInput = document.createElement('input');
          subjectInput.id = 'preview-contact-subject';
          subjectInput.type = 'text';
          subjectInput.placeholder = 'Subject / Inquiry Topic';
          subjectInput.className = 'w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white';
          form.insertBefore(subjectInput, form.querySelector('textarea'));
        }
      } else if (subjectInput) {
        subjectInput.style.display = (val === false || val === 'false') ? 'none' : 'block';
      }
    } else if (propId === 'store_address') {
      const addr = document.querySelector('#preview-section-sec_map_contact p') || document.getElementById('preview-contact-address');
      if (addr) addr.innerHTML = `<strong>ArtisanCrafts Flagship Studio</strong><br/>${val}`;
    } else if (propId === 'header_style') {
      const headerCapsule = document.querySelector('#preview-section-sec_header .master-header-capsule');
      if (headerCapsule) {
        if (val === 'sovereign_capsule') {
          headerCapsule.className = 'master-header-capsule relative flex items-center justify-between h-16 px-3 sm:px-4 rounded-2xl backdrop-blur-2xl flex-nowrap gap-1.5 xl:gap-2.5 bg-white/80 dark:bg-black/60 border border-black/10 dark:border-white/10 shadow-lg';
        } else if (val === 'edge_to_edge') {
          headerCapsule.className = 'master-header-capsule relative flex items-center justify-between h-16 px-4 rounded-none flex-nowrap gap-1.5 bg-white dark:bg-slate-900 border-b border-black/10';
        }
      }
    } else if (propId === 'signin_style') {
      const signinBtn = document.getElementById('storefront-signin-btn');
      const custProfile = document.getElementById('customer-profile-container');
      if (val === 'avatar_dropdown') {
        if (signinBtn) signinBtn.classList.add('hidden');
        if (custProfile) custProfile.classList.remove('hidden');
      } else {
        if (custProfile) custProfile.classList.add('hidden');
        if (signinBtn) {
          signinBtn.classList.remove('hidden');
          signinBtn.style.display = 'inline-flex';
          if (val === 'pill_capsule') {
            signinBtn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-primary bg-primary/10 border border-primary/30 hover:bg-primary/20 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm';
          } else if (val === 'solid_emerald') {
            signinBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm';
          }
        }
      }
    } else if (propId === 'cart_button_style') {
      const cartBtn = document.getElementById('open-cart-btn') || document.querySelector('#preview-section-sec_header button:has([class*="shopping"])');
      if (cartBtn) {
        if (val === 'emerald_pill') {
          cartBtn.className = 'flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0';
        } else if (val === 'badge_counter') {
          cartBtn.className = 'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-600 bg-emerald-500/15 border border-emerald-500/30 transition-all cursor-pointer whitespace-nowrap shrink-0';
        }
      }
    } else if (propId === 'announcement_style') {
      const ann = document.getElementById('preview-section-sec_announcement');
      if (ann) {
        if (val === 'gradient_ribbon') {
          ann.style.background = 'linear-gradient(to right, #ea580c, #c2410c)';
          ann.style.color = '#ffffff';
        } else if (val === 'minimal_pill') {
          ann.style.background = '#f8fafc';
          ann.style.color = '#0f172a';
        }
      }
    } else if (propId === 'timer_text') {
      const timer = document.getElementById('preview-announcement-timer') || document.querySelector('#preview-section-sec_announcement .timer-clock');
      if (timer) timer.textContent = val;
    } else if (propId === 'coupon_code') {
      const codeEl = document.getElementById('preview-offer-code') || document.querySelector('#preview-section-sec_offer code') || document.querySelector('#preview-section-sec_offer .coupon-badge');
      if (codeEl) codeEl.textContent = val;
    } else if (propId === 'trust_pill_text') {
      const pill = document.getElementById('preview-hero-trust-pill') || document.querySelector('#preview-section-sec_hero .trust-badge');
      if (pill) pill.textContent = val;
    }

    // Direct active inspected element overrides if element was clicked on canvas
    if (window.activeInspectedElement) {
      if (propId === 'text_content') window.activeInspectedElement.innerText = val;
      if (propId === 'font_size') window.activeInspectedElement.style.fontSize = val;
      if (propId === 'fg_color') window.activeInspectedElement.style.color = val;
      if (propId === 'bg_color') window.activeInspectedElement.style.backgroundColor = val;
    }

    const saveBtnText = document.getElementById('customizer-save-btn-text');
    if (saveBtnText) saveBtnText.textContent = 'Save *';

    // Realtime Debounced Auto-Sync Code & Template Generation
    clearTimeout(window._customizerAutoSyncTimer);
    window._customizerAutoSyncTimer = setTimeout(() => {
      window.saveSectionSettingsFromSidebar(cleanSecId, true);
    }, 700);
  };

  window.onCustomizerBlockLiveInput = function (sectionId, blockType, fld, val) {
    if (fld === 'heading' || fld === 'title') {
      const el = document.querySelector(`#preview-section-sec_${sectionId} [data-block="${blockType}"] h3, #preview-section-sec_${sectionId} h3`);
      if (el) el.textContent = val;
    }
  };

  // 5. Section Reordering (Up / Down)
  window.moveSectionOrder = function (sectionId, direction) {
    const cleanId = (sectionId || '').replace(/^sec_/, '');
    const el = document.getElementById(`preview-section-sec_${cleanId}`) ||
               document.getElementById(`preview-section-${cleanId}`) ||
               document.getElementById(`section-${cleanId}`) ||
               document.getElementById(cleanId);
    if (!el || !el.parentNode) return;

    if (direction === 'up') {
      const prev = el.previousElementSibling;
      if (prev && (!prev.id || !prev.id.includes('preview-bar'))) {
        el.parentNode.insertBefore(el, prev);
        if (window.sellerShowToast) window.sellerShowToast(`▲ Moved section "${cleanId}" up!`, 'swap_vert');
      }
    } else if (direction === 'down') {
      const next = el.nextElementSibling;
      if (next) {
        el.parentNode.insertBefore(next, el);
        if (window.sellerShowToast) window.sellerShowToast(`▼ Moved section "${cleanId}" down!`, 'swap_vert');
      }
    }

    // Collect all section IDs in current DOM order and persist to backend
    const storeId = window.getActiveStoreId();
    const mainEl = document.querySelector('main') || document.body;
    const currentOrder = Array.from(mainEl.querySelectorAll('[id^="preview-section-sec_"], [id^="preview-section-"]'))
      .map(node => node.id.replace(/^preview-section-/, ''));

    if (currentOrder.length > 0) {
      fetch(`/api/seller/${storeId}/theme-template/section/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newOrder: currentOrder, targetGroup: 'main' })
      }).catch(err => console.warn('[VisualEditor] Reorder persist error:', err));

      try {
        localStorage.setItem('theme_updated_timestamp', Date.now().toString());
      } catch (e) {}
    }
  };

  // 6. Section Visibility Toggle
  window.toggleSectionVisibility = function (sectionId) {
    const cleanId = (sectionId || '').replace(/^sec_/, '');
    const el = document.getElementById(`preview-section-sec_${cleanId}`) ||
               document.getElementById(`preview-section-${cleanId}`) ||
               document.getElementById(`preview-section-${sectionId}`) ||
               document.getElementById(`section-${cleanId}`) ||
               document.getElementById(cleanId) ||
               document.getElementById(sectionId);
    if (!el) return;

    const isHidden = el.classList.toggle('hidden');
    el.style.display = isHidden ? 'none' : '';

    // Update eye icons across both Customizer tree and Settings Hub sections tree
    const eyeBtns = [
      document.getElementById(`tree-eye-${cleanId}`),
      document.getElementById(`tree-eye-${sectionId}`),
      document.getElementById(`tree-eye-sec_${cleanId}`),
      document.getElementById(`eye-btn-${cleanId}`),
      document.getElementById(`eye-btn-${sectionId}`),
      document.getElementById(`eye-btn-sec_${cleanId}`),
      document.getElementById('sidebar-inspector-eye-btn')
    ];
    eyeBtns.forEach(btn => {
      if (btn) {
        btn.innerHTML = isHidden
          ? `<span class="material-symbols-outlined text-sm text-amber-500">visibility_off</span>`
          : `<span class="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400">visibility</span>`;
      }
    });

    // Update storeCustomSections state if defined in hub
    if (window.storeCustomSections && Array.isArray(window.storeCustomSections)) {
      const s = window.storeCustomSections.find(item => item.id === sectionId || item.id === `sec_${cleanId}` || item.id === cleanId);
      if (s) s.enabled = !isHidden;
    }

    if (window.sellerShowToast) {
      window.sellerShowToast(`Section "${cleanId}" is now ${isHidden ? 'hidden' : 'visible'} ✓`, isHidden ? 'visibility_off' : 'visibility');
    }

    // Real-time backend persistence
    const storeId = window.getActiveStoreId();
    fetch(`/api/seller/${storeId}/theme-customizer/section`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: { id: sectionId, enabled: !isHidden } })
    }).catch(err => console.warn('[VisualEditor] Toggle persist error:', err));

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}
  };

  // 7. Remove Section Action
  window.removeCurrentSectionFromCustomizer = function (sectionId) {
    const cleanId = (sectionId || window.activeCustomizerSectionId || '').replace(/^sec_/, '');
    const el = document.getElementById(`preview-section-sec_${cleanId}`) ||
               document.getElementById(`preview-section-${cleanId}`) ||
               document.getElementById(`section-${cleanId}`) ||
               document.getElementById(cleanId);
    if (el) {
      el.remove();
    }
    const treeRow = document.querySelector(`[data-section-id="${cleanId}"]`) || document.querySelector(`[data-section-id="sec_${cleanId}"]`);
    if (treeRow) treeRow.remove();

    window.closeComponentInspectorSidebar();
    if (window.sellerShowToast) {
      window.sellerShowToast(`🗑️ Removed section "${cleanId}" from storefront!`, 'delete');
    }

    // Real-time backend sync
    const storeId = window.getActiveStoreId();
    fetch(`/api/seller/${storeId}/theme-customizer/section/${cleanId}`, { method: 'DELETE' }).catch(() => {});
    fetch(`/api/seller/${storeId}/theme-template/section/remove`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sectionId: cleanId })
    }).catch(() => {});

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}
  };

  // 8. Device Viewport Switcher (Desktop 100% vs Mobile iPhone 390px)
  window.setDeviceViewport = function (mode) {
    const mainEl = document.querySelector('main') || document.body;
    const desktopBtn = document.getElementById('viewport-btn-desktop');
    const mobileBtn = document.getElementById('viewport-btn-mobile');

    if (mode === 'mobile') {
      mainEl.style.maxWidth = '390px';
      mainEl.style.margin = '20px auto';
      mainEl.style.borderRadius = '36px';
      mainEl.style.boxShadow = '0 25px 60px -15px rgba(0,0,0,0.6), 0 0 0 10px #1e293b, 0 0 0 12px #334155';
      mainEl.style.overflow = 'hidden';
      mainEl.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      if (mobileBtn) mobileBtn.className = 'p-1 rounded text-emerald-400 bg-white/10 hover:text-white cursor-pointer transition-colors';
      if (desktopBtn) desktopBtn.className = 'p-1 rounded text-slate-400 hover:text-white cursor-pointer transition-colors';
      if (window.sellerShowToast) window.sellerShowToast('📱 Mobile iPhone Viewport (390px)', 'smartphone');
    } else {
      mainEl.style.maxWidth = '100%';
      mainEl.style.margin = '0 auto';
      mainEl.style.borderRadius = '0';
      mainEl.style.boxShadow = 'none';
      if (desktopBtn) desktopBtn.className = 'p-1 rounded text-emerald-400 bg-white/10 hover:text-white cursor-pointer transition-colors';
      if (mobileBtn) mobileBtn.className = 'p-1 rounded text-slate-400 hover:text-white cursor-pointer transition-colors';
      if (window.sellerShowToast) window.sellerShowToast('💻 Desktop Viewport (100%)', 'desktop_windows');
    }
  };

  // 9. Page / Template Navigator
  window.navigateToCustomizerPage = function (page) {
    if (page === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (page === 'product') {
      const prodSec = document.getElementById('preview-hero-img') || document.getElementById('catalog-section');
      if (prodSec) prodSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (page === 'collection') {
      const colSec = document.getElementById('collection') || document.getElementById('catalog-section');
      if (colSec) colSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (page === 'cart') {
      if (typeof window.openStoreCartDrawer === 'function') {
        window.openStoreCartDrawer();
      } else if (typeof window.toggleCartDrawer === 'function') {
        window.toggleCartDrawer();
      } else {
        const cartDrawer = document.getElementById('store-cart-drawer') || document.getElementById('cart-drawer');
        if (cartDrawer) cartDrawer.classList.remove('hidden', 'translate-x-full');
      }
    } else if (page === 'footer') {
      const footer = document.getElementById('preview-section-sec_footer') || document.querySelector('footer');
      if (footer) footer.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  };

  // 10. Undo / Redo Actions
  window.customizerUndo = function () {
    if (!window.customizerHistory.past || window.customizerHistory.past.length === 0) {
      if (window.sellerShowToast) window.sellerShowToast('Nothing to undo', 'info');
      return;
    }
    const action = window.customizerHistory.past.pop();
    window.customizerHistory.future.push(action);
    if (action.propId) {
      window.onCustomizerLiveInput(action.sectionId, action.propId, action.oldVal, true);
      const input = document.getElementById(`prop-${action.sectionId}-${action.propId}`);
      if (input) input.value = action.oldVal;
    }
    if (window.sellerShowToast) window.sellerShowToast('↩ Undid last change', 'undo');
  };

  window.customizerRedo = function () {
    if (!window.customizerHistory.future || window.customizerHistory.future.length === 0) {
      if (window.sellerShowToast) window.sellerShowToast('Nothing to redo', 'info');
      return;
    }
    const action = window.customizerHistory.future.pop();
    window.customizerHistory.past.push(action);
    if (action.propId) {
      window.onCustomizerLiveInput(action.sectionId, action.propId, action.newVal, true);
      const input = document.getElementById(`prop-${action.sectionId}-${action.propId}`);
      if (input) input.value = action.newVal;
    }
    if (window.sellerShowToast) window.sellerShowToast('↪ Redid change', 'redo');
  };

  // 11. Canvas Hover Inspection (2px blue outline & click-to-edit)
  window.enableCanvasHoverInspection = function () {
    if (!isVisualEditorAllowedOnCurrentPage()) return;
    const sections = document.querySelectorAll('[id^="preview-section-"], [data-component-type], [data-editable="true"]');
    sections.forEach(sec => {
      sec.addEventListener('mouseenter', function () {
        if (!window.isVisualEditorActive) return;
        this.style.outline = '2px solid #005bd3';
        this.style.outlineOffset = '-2px';
        this.style.cursor = 'pointer';
      });
      sec.addEventListener('mouseleave', function () {
        this.style.outline = '';
        this.style.outlineOffset = '';
      });
      sec.addEventListener('click', function (e) {
        if (!window.isVisualEditorActive) return;
        e.stopPropagation();
        e.preventDefault();
        window.openComponentInspectorSidebar(null, this);
      });
    });
  };

  // Auto-initialize when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.initVisualEditor());
  } else {
    window.initVisualEditor();
  }

})();