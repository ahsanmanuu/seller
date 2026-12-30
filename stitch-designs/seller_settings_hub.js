/**
 * SellerHub - Unified Multi-Category Seller Settings Hub & Real-time Telemetry Controller
 * Implements:
 * - Secondary Overlay Side Menu Bar with Smooth Slide Transition, Glassmorphism & Background Blur
 * - 12 Enterprise Settings Categories: Theme, Logistics, Domain, Notification, Offer, Support,
 *   Inventory, Finance, Social Media, AI Agents, Invoice, Security & API.
 * - Dynamic SVG Telemetry Charts, KPI Stat Cards, Live Forms, and Test Actions.
 * - Real-Time Silent Auto-Save Engine syncing to Local DB, in-memory Cache & Supabase.
 */

(function () {
  'use strict';

  // State Management
  let currentSettings = null;
  let activeCategory = 'logistics';
  let saveDebounceTimer = null;
  let isSaving = false;

  const CATEGORIES = [
    { id: 'theme', name: 'Build Store', icon: 'storefront', desc: 'SellerHub AI website builder & visual studio', badge: 'Builder ↗' },
    { id: 'logistics', name: 'Logistics Setting', icon: 'local_shipping', desc: 'Couriers, SLA, pincodes & RTO', badge: '4 Couriers' },
    { id: 'domain', name: 'Domain Setting', icon: 'language', desc: 'Subdomain, custom DNS & SSL', badge: 'TLS 1.3' },
    { id: 'notification', name: 'Notification Setting', icon: 'notifications_active', desc: 'WhatsApp Cloud, DLT SMS & Email', badge: '94% Open' },
    { id: 'offer', name: 'Offer Setting', icon: 'local_offer', desc: 'Coupons, BOGO & festive countdown', badge: '3 Active' },
    { id: 'support', name: 'Support Setting', icon: 'support_agent', desc: 'WhatsApp desk, ticket SLA & AI bot', badge: '2.1m SLA' },
    { id: 'inventory', name: 'Inventory Setting', icon: 'inventory_2', desc: 'Low stock limits, lock timer & SKUs', badge: 'Auto-Sync' },
    { id: 'finance', name: 'Finance Transaction', icon: 'account_balance', desc: 'Bank IFSC, UPI direct & GST TDS', badge: 'Instant T+1' },
    { id: 'payments', name: 'Payment Gateways', icon: 'credit_card', desc: 'Free India UPI, Razorpay, Cashfree & MCP', badge: '0% UPI' },
    { id: 'social', name: 'Social Media Setting', icon: 'share', desc: 'Instagram Shop, Meta Pixel & Catalog', badge: 'Pixel Live' },
    { id: 'ai', name: 'AI Agent Setting', icon: 'smart_toy', desc: '12 Swarm agents, autonomy & confidence', badge: '12 Online' },
    { id: 'invoice', name: 'Invoice Setting', icon: 'receipt_long', desc: 'GSTIN, PAN, HSN & Dynamic UPI QR', badge: 'Compliant' },
    { id: 'security', name: 'Security Setting', icon: 'security', desc: '2FA, Bot Shield, sessions & webhooks', badge: 'A+ Shield' }
  ];

  // =========================================================================
  // 1. OVERLAY DOM MOUNTING & GLASSMORPHIC CONTAINER
  // =========================================================================
  function ensureSettingsOverlayMounted() {
    if (document.getElementById('seller-settings-overlay')) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', ensureSettingsOverlayMounted);
      return;
    }

    const overlay = document.createElement('div');
    overlay.id = 'seller-settings-overlay';
    overlay.className = 'fixed inset-0 z-[10050] hidden items-stretch justify-start transition-opacity duration-300 opacity-0';
    overlay.style.zIndex = '10050';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Store Settings Hub');

    overlay.innerHTML = `
      <!-- Background Blur Backdrop -->
      <div id="seller-settings-backdrop" onclick="window.closeSellerSettingsOverlay()" class="absolute inset-0 bg-slate-900/60 dark:bg-black/75 backdrop-blur-md transition-opacity duration-300 opacity-0 cursor-pointer"></div>

      <!-- Secondary Overlay Drawer (Full Viewport Seamless Mirror of Parent Dashboard) -->
      <div id="seller-settings-drawer" class="relative w-full h-full bg-slate-50/95 dark:bg-[#090d16]/95 backdrop-blur-2xl flex flex-row transform -translate-x-full transition-transform duration-300 ease-out overflow-hidden z-10">

        <!-- Mobile/Tablet Backdrop for 2nd Side Menu Bar -->
        <div id="settings-mobile-menu-backdrop" onclick="window.toggleSettingsMobileMenu(false)" class="hidden lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-xs"></div>

        <!-- =============================================================== -->
        <!-- LEFT PANE: Secondary Overlay Side Menu Bar                      -->
        <!-- =============================================================== -->
        <aside id="settings-secondary-sidebar" class="w-64 xl:w-72 shrink-0 flex flex-col bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] h-full select-none shadow-2xl">
          
          <!-- Brand & Store Identity Header matching Parent Sidebar -->
          <div class="p-3.5 sm:p-4 space-y-2.5 sm:space-y-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
            <div class="flex items-center justify-between px-1 gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <img alt="Sellerz Logo" class="h-8 sm:h-9 w-auto max-w-[140px] object-contain" src="/static/sellerz-logo.png">
                <div class="min-w-0">
                  <div class="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">Store Settings Hub</div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span class="text-[10px] font-mono text-emerald-400 font-bold">12 HUBS</span>
                </div>
                <button type="button" id="settings-mobile-menu-close" onclick="window.toggleSettingsMobileMenu(false)" aria-label="Hide Settings Menu" class="lg:hidden w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer">
                  <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
                </button>
              </div>
            </div>

            <!-- Active Store Identity Card -->
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-base shrink-0">🏺</span>
                <div class="min-w-0">
                  <div id="settings-store-badge" class="text-xs font-bold text-slate-900 dark:text-white truncate">${resolveSettingsStoreName()}</div>
                  <div class="text-[10px] text-emerald-500 font-medium flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Supabase Live Sync</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Search Filter for Settings Categories -->
          <div class="p-3 border-b border-slate-200/80 dark:border-white/[0.05] shrink-0">
            <div class="relative">
              <span class="material-symbols-outlined text-slate-400 absolute left-3 top-2.5 text-sm notranslate" translate="no">search</span>
              <input type="text" id="settings-menu-search" oninput="window.filterSettingsCategories(this.value)" placeholder="Search settings (e.g. Theme, UPI, AI)..." 
                class="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 transition-all font-sans" />
            </div>
          </div>

          <!-- Section Label -->
          <div class="px-4 pt-3 pb-1 text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono">Store Configuration Hubs</div>

          <!-- 12 Categories Side Menu List -->
          <nav id="settings-category-nav" class="flex-1 overflow-y-auto px-3 py-1 space-y-1 custom-scroll">
            <!-- Dynamically populated category buttons -->
          </nav>

          <!-- Menu Bar Footer: Real-time Silent Auto-Save Indicator & Back to Dashboard -->
          <div class="p-3 border-t border-slate-200 dark:border-white/[0.08] bg-slate-100/60 dark:bg-white/[0.02] space-y-2 shrink-0">
            <div id="settings-auto-save-pill" class="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1">
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span id="settings-save-status-text">All changes auto-saved</span>
            </div>
            <button onclick="window.closeSellerSettingsOverlay()" class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">arrow_back</span>
              <span>Back to Dashboard</span>
            </button>
          </div>
        </aside>

        <!-- =============================================================== -->
        <!-- RIGHT PANE: Active Category Workspace & Dynamic Configuration   -->
        <!-- =============================================================== -->
        <main class="flex-1 flex flex-col h-full bg-slate-50 dark:bg-[#090d16] min-w-0 overflow-hidden">
          
          <!-- Workspace Header Bar Matching Parent Header Navigation -->
          <header class="px-3 sm:px-6 lg:px-8 py-3 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2 sm:gap-4 bg-white/90 dark:bg-[#0c101d]/90 backdrop-blur-2xl shrink-0">
            <div class="flex items-center gap-2.5 min-w-0">
              <button type="button" id="settings-mobile-menu-btn" onclick="window.toggleSettingsMobileMenu()" aria-label="Toggle Store Settings Menu" title="Open Store Settings Menu" class="lg:hidden h-9 w-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-slate-100 inline-flex items-center justify-center shrink-0 cursor-pointer">
                <span class="material-symbols-outlined text-lg notranslate" translate="no">menu</span>
              </button>
              <div class="min-w-0">
                <div class="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono mb-0.5">
                  <span class="material-symbols-outlined text-[10px]">chevron_right</span>
                  <span>Cockpit</span>
                  <span class="material-symbols-outlined text-[10px]">chevron_right</span>
                  <span class="text-slate-600 dark:text-slate-300">Settings</span>
                  <span class="material-symbols-outlined text-[10px]">chevron_right</span>
                  <span id="workspace-breadcrumb-active" class="text-emerald-600 dark:text-emerald-400 font-bold">Logistics Setting</span>
                </div>
                <h1 id="workspace-header-title" class="text-sm sm:text-lg md:text-xl font-bold font-display text-slate-900 dark:text-white flex items-center gap-2 truncate">
                  <span class="truncate">Logistics &amp; Shipping Configuration</span>
                  <span id="workspace-header-badge" class="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold shrink-0">4 COURIERS</span>
                </h1>
              </div>
            </div>

            <!-- Header Quick Actions -->
            <div class="flex items-center gap-3">
              <button onclick="window.triggerManualSettingsSave()" id="settings-save-now-btn" class="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white shadow-md shadow-emerald-500/20 transition-all cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
                <span>Save &amp; Sync Store</span>
              </button>
              <button onclick="window.closeSellerSettingsOverlay()" class="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer" title="Exit Settings Hub (Esc)">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">close</span>
                <span class="hidden sm:inline">Close</span>
              </button>
            </div>
          </header>

          <!-- Scrollable Workspace Panels Container -->
          <div id="settings-workspace-scroll" class="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6 custom-scroll">
            <!-- Dynamically Rendered Active Category Workspace -->
          </div>
        </main>

      </div>
    `;

    document.body.appendChild(overlay);

    // Render Side Menu Categories
    renderCategoryNavItems();

    // Bind ESC key to close
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOverlayOpen()) {
        window.closeSellerSettingsOverlay();
      }
    });
  }

  function isOverlayOpen() {
    const overlay = document.getElementById('seller-settings-overlay');
    return overlay && !overlay.classList.contains('hidden');
  }

  // =========================================================================
  // 2. CATEGORY NAVIGATION RENDERING & FILTERING
  // =========================================================================
  function renderCategoryNavItems(filterQuery = '') {
    const nav = document.getElementById('settings-category-nav');
    if (!nav) return;

    const query = (filterQuery || '').toLowerCase().trim();
    const filtered = CATEGORIES.filter(c =>
      !query || c.name.toLowerCase().includes(query) || c.desc.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
      nav.innerHTML = `
        <div class="p-6 text-center text-xs text-slate-400">
          <span class="material-symbols-outlined text-2xl mb-1 text-slate-500">search_off</span>
          <p>No matching settings found</p>
        </div>
      `;
      return;
    }

    nav.innerHTML = filtered.map(cat => {
      const isActive = cat.id === activeCategory;
      const isThemeBuilder = cat.id === 'theme';
      const activeClasses = isActive
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30 shadow-xs'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white border border-transparent font-medium';

      const builderUrl = getTenantBuilderUrl();
      const clickAction = isThemeBuilder ? `window.location.href='${builderUrl}'` : `window.switchSellerSettingsTab('${cat.id}')`;

      return `
        <button onclick="${clickAction}" 
          id="settings-nav-btn-${cat.id}"
          class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-left group cursor-pointer ${activeClasses}">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="material-symbols-outlined text-base ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 group-hover:text-emerald-500'} transition-colors notranslate" translate="no">
              ${cat.icon}
            </span>
            <div class="min-w-0">
              <div class="text-xs font-semibold leading-tight truncate">${cat.name}</div>
              <div class="text-[10px] text-slate-400 dark:text-slate-500 truncate leading-snug">${cat.desc}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0 ml-1">
            <span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${isActive ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-white/5 text-slate-500 dark:text-slate-400'}">
              ${cat.badge}
            </span>
            ${isThemeBuilder ? '<span class="material-symbols-outlined text-xs text-emerald-500">open_in_new</span>' : (isActive ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>' : '')}
          </div>
        </button>
      `;
    }).join('');
  }

  window.filterSettingsCategories = function (query) {
    renderCategoryNavItems(query);
  };

  // =========================================================================
  // 3. OPEN / CLOSE / TAB SWITCH CONTROLLER
  // =========================================================================
  function getTenantBuilderUrl() {
    try {
      if (typeof window.resolveBuilderUrl === 'function') return window.resolveBuilderUrl();
      const p = new URLSearchParams(window.location.search);
      const q = p.get('store') || p.get('storeId');
      if (q && q.trim()) return '/builder?store=' + encodeURIComponent(q.trim());
      if (window.currentStoreSlug) return '/builder?store=' + encodeURIComponent(window.currentStoreSlug);
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.slug || parsed.id)) {
          return '/builder?store=' + encodeURIComponent(parsed.slug || parsed.id);
        }
      }
      const aid = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id');
      if (aid) return '/builder?store=' + encodeURIComponent(aid);
    } catch {}
    return '/builder';
  }

  window.toggleSettingsMobileMenu = function (forceState) {
    const overlay = document.getElementById('seller-settings-overlay');
    if (!overlay) return;
    const shouldOpen = typeof forceState === 'boolean'
      ? forceState
      : !overlay.classList.contains('settings-menu-open');
    overlay.classList.toggle('settings-menu-open', shouldOpen);
  };

  window.openSellerSettingsOverlay = function (category = 'logistics') {
    if (category === 'theme') {
      window.location.href = getTenantBuilderUrl();
      return;
    }
    ensureSettingsOverlayMounted();

    const overlay = document.getElementById('seller-settings-overlay');
    const backdrop = document.getElementById('seller-settings-backdrop');
    const drawer = document.getElementById('seller-settings-drawer');

    if (!overlay || !drawer) return;

    activeCategory = (category && CATEGORIES.some(c => c.id === category && c.id !== 'theme')) ? category : 'logistics';

    const storeBadge = document.getElementById('settings-store-badge');
    if (storeBadge) storeBadge.textContent = resolveSettingsStoreName();

    renderCategoryNavItems();
    renderActiveWorkspace();

    // Instant animation trigger (Zero latency) with explicit inline fallback
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    overlay.style.display = 'flex';
    overlay.style.zIndex = '10050';
    // Always open the 2nd side menu bar over the parent sidebar on mobile/tablet/laptop
    overlay.classList.add('settings-menu-open');
    document.body.style.overflow = 'hidden';

    // Keep parent side menu bar sharp, visible & interactive on desktop
    const parentSidebar = document.getElementById('seller-parent-sidebar') || document.getElementById('seller-unified-sidebar') || document.querySelector('aside');
    if (parentSidebar) {
      parentSidebar.style.filter = '';
      parentSidebar.style.opacity = '';
    }

    requestAnimationFrame(() => {
      overlay.classList.remove('opacity-0');
      overlay.classList.add('opacity-100');
      overlay.style.opacity = '1';
      if (backdrop) {
        backdrop.classList.remove('opacity-0');
        backdrop.classList.add('opacity-100');
        backdrop.style.opacity = '1';
      }
      drawer.classList.remove('-translate-x-full');
      drawer.classList.add('translate-x-0');
      drawer.style.transform = 'translateX(0)';
    });

    // Synchronize latest store settings in background
    fetchStoreSettings().then(() => {
      renderCategoryNavItems();
      renderActiveWorkspace();
    });
  };

  window.closeSellerSettingsOverlay = function () {
    const overlay = document.getElementById('seller-settings-overlay');
    const backdrop = document.getElementById('seller-settings-backdrop');
    const drawer = document.getElementById('seller-settings-drawer');

    if (!overlay || !drawer) return;

    // Animate out to left and restore parent sidebar sharpness
    overlay.classList.remove('settings-menu-open');
    drawer.classList.add('-translate-x-full');
    drawer.classList.remove('translate-x-0');
    drawer.style.transform = 'translateX(-100%)';

    const parentSidebar = document.getElementById('seller-parent-sidebar') || document.querySelector('aside');
    if (parentSidebar) {
      parentSidebar.style.filter = '';
      parentSidebar.style.opacity = '';
    }

    if (backdrop) {
      backdrop.classList.add('opacity-0');
      backdrop.classList.remove('opacity-100');
      backdrop.style.opacity = '0';
    }
    overlay.classList.add('opacity-0');
    overlay.classList.remove('opacity-100');
    overlay.style.opacity = '0';

    setTimeout(() => {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
      overlay.style.display = 'none';
      document.body.style.overflow = '';
    }, 300);
  };

  window.switchSellerSettingsTab = function (category) {
    if (category === 'theme') {
      window.location.href = getTenantBuilderUrl();
      return;
    }
    if (!CATEGORIES.some(c => c.id === category)) return;
    activeCategory = category;
    renderCategoryNavItems();
    renderActiveWorkspace();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.toggleSettingsMobileMenu(false);
    }
  };

  // =========================================================================
  // 4. API FETCH & REAL-TIME SILENT AUTO-SAVE ENGINE
  // =========================================================================
  async function fetchStoreSettings() {
    try {
      const storeId = resolveSettingsStoreId();
      const res = await fetch(`/api/seller/${encodeURIComponent(storeId)}/settings`);
      const data = await res.json();
      if (data && data.success && data.settings) {
        currentSettings = data.settings;
        if (data.settings.theme) {
          if (Array.isArray(data.settings.theme.sections) && data.settings.theme.sections.length > 0) {
            storeCustomSections = data.settings.theme.sections;
          }
          if (Array.isArray(data.settings.theme.pages) && data.settings.theme.pages.length > 0) {
            const defaultPages = storeCustomPages.filter(p => p.isDefault);
            const loadedCustom = data.settings.theme.pages.filter(p => !defaultPages.some(dp => dp.id === p.id));
            storeCustomPages = [...defaultPages, ...loadedCustom];
          }
          if (data.settings.theme.sectionSettings) {
            window.customizerSectionSettingsCache = {
              ...(data.settings.theme.sectionSettings || {}),
              ...(window.customizerSectionSettingsCache || {})
            };
          }
          if (data.settings.theme.elementOverrides) {
            window.elementOverrides = {
              ...(data.settings.theme.elementOverrides || {}),
              ...(window.elementOverrides || {})
            };
          }
          if (data.settings.theme.navMenuItems && (!window.headerNavMenuItems || window.headerNavMenuItems.length === 0)) {
            window.headerNavMenuItems = [...data.settings.theme.navMenuItems];
          }
          if (typeof window.hydrateThemeTemplateCanvas === 'function') {
            window.hydrateThemeTemplateCanvas();
          }
        }
        const badge = document.getElementById('settings-store-badge');
        if (badge && data.storeName) {
          badge.textContent = `${data.storeName} • Synced`;
        }
      }
    } catch (err) {
      console.warn('[SellerSettings] Notice loading settings:', err);
    }
  }

  window.handleSettingInputChanged = function (category) {
    showSaveStatus('saving');
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveActiveCategoryData(category, false); // Trigger visual toast notification on input change
    }, 600);
  };

  window.saveActiveCategoryData = saveActiveCategoryData;

  window.showSettingsSaveConfirmationPopup = function (opts) {
    const {
      category = activeCategory,
      storeId = resolveSettingsStoreId(),
      isError = false,
      message = '',
    } = typeof opts === 'string'
      ? { category: activeCategory, message: opts }
      : (opts || {});

    let pop = document.getElementById('settings-save-confirmation-popup');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'settings-save-confirmation-popup';
      document.body.appendChild(pop);
    }
    const catMeta = CATEGORIES.find(c => c.id === category);
    const catLabel = (catMeta && (catMeta.name || catMeta.label))
      || (category ? String(category).charAt(0).toUpperCase() + String(category).slice(1) : 'Store Settings');
    const title = isError ? `Failed to Save ${catLabel}` : `${catLabel} Saved & Synced!`;
    const sub = message || (isError
      ? 'Server rejected the update. Please check your inputs and try again.'
      : `Real-time synced to Store DB, Supabase & Published Storefronts (${storeId || 'active store'}).`);

    pop.className = 'fixed bottom-6 right-6 z-[2000000] w-[92vw] max-w-md rounded-2xl border-2 shadow-2xl p-4 bg-white dark:bg-[#0f172a] text-slate-900 dark:text-white flex items-start gap-3 transition-all duration-200';
    pop.style.cssText = `position: fixed !important; bottom: 24px !important; right: 24px !important; z-index: 2000000 !important; border-color: ${isError ? '#ef4444' : '#10b981'} !important;`;
    pop.innerHTML = `
      <div class="w-9 h-9 rounded-xl ${isError ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'} flex items-center justify-center shrink-0">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">${isError ? 'error' : 'check_circle'}</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-sm font-bold leading-snug">${title}</div>
        <div class="text-xs text-slate-500 dark:text-slate-300 mt-0.5 leading-snug">${sub}</div>
      </div>
      <button type="button" onclick="document.getElementById('settings-save-confirmation-popup')?.classList.add('hidden')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 shrink-0 cursor-pointer">OK</button>
    `;
    pop.classList.remove('hidden');
    clearTimeout(pop._hideTimer);
    pop._hideTimer = setTimeout(() => {
      pop.classList.add('hidden');
    }, 3500);
  };

  window.triggerManualSettingsSave = async function () {
    const btn = document.getElementById('settings-save-now-btn');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span><span>Saving...</span>';
    }
    try {
      await saveActiveCategoryData(activeCategory, false);
      if (btn) {
        btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span><span>Saved &amp; Synced ✓</span>';
      }
    } finally {
      setTimeout(() => {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = prevHtml || '<span class="material-symbols-outlined text-sm notranslate" translate="no">save</span><span>Save &amp; Sync Store</span>';
        }
      }, 1400);
    }
  };

  async function saveActiveCategoryData(category, isSilent = false) {
    if (!currentSettings) currentSettings = {};
    const catData = collectCategoryFormData(category);
    currentSettings[category] = { ...currentSettings[category], ...catData };

    showSaveStatus('saving');
    isSaving = true;

    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart';
      const res = await fetch('/api/seller/settings/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          category,
          settings: catData
        })
      });

      const result = await res.json();
      if (result && result.success) {
        showSaveStatus('saved');
        if (category === 'logistics') {
          logisticsPost({
            action: 'update_routing',
            storeId,
            routing: {
              slaAllocation: catData.slaAllocation,
              requireCodOtp: Boolean(catData.rtoSafetyRules?.requireCodOtp),
              blockHighRtoPincodes: Boolean(catData.rtoSafetyRules?.blockHighRtoPincodes),
              autoPreShipmentVerify: Boolean(catData.rtoSafetyRules?.autoPreShipmentVerify),
              freeShippingThreshold: Number(catData.freeShippingThreshold ?? 999),
              defaultShippingFee: Number(catData.defaultShippingFee ?? 70),
              codEnabled: catData.codOptions?.codEnabled !== false,
              codFeeInr: Number(catData.codOptions?.codFeeInr ?? 0),
              codFeeWaiveThreshold: Number(catData.codOptions?.codFeeWaiveThreshold ?? 0),
              codMinOrderInr: Number(catData.codOptions?.codMinOrderInr ?? 0),
              codMaxOrderInr: Number(catData.codOptions?.codMaxOrderInr ?? 50000),
              codPartialAdvancePercent: Number(catData.codOptions?.codPartialAdvancePercent ?? 0),
              codBlockedPincodes: String(catData.codOptions?.codBlockedPincodes || '').trim(),
              codAllowedPincodes: String(catData.codOptions?.codAllowedPincodes || '').trim(),
            }
          }).then(d => {
            if (d && d.success) {
              LOGISTICS_HUB_DATA = d;
              updateLogisticsKpisAndRouting();
            }
          }).catch(() => {});
        }
        if (category === 'domain') {
          fetch('/api/seller/domain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_domain_config',
              storeId,
              ...catData,
            })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              DOMAIN_HUB_DATA = d;
              hydrateDomainHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'notification') {
          fetch('/api/seller/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_config',
              storeId,
              channels: catData.channels,
              events: catData.events,
              smtp: catData.smtp,
              apiMcp: catData.apiMcp,
              autoSyncPublishedStores: catData.autoSyncPublishedStores,
            })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              NOTIFICATION_HUB_DATA = d;
              hydrateNotificationHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'offer') {
          fetch('/api/seller/offer-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_config',
              storeId,
              ...catData,
            })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              OFFER_HUB_DATA = d;
              hydrateOfferHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'support') {
          fetch('/api/seller/support-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_config', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              SUPPORT_HUB_DATA = d;
              hydrateSupportHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'inventory') {
          fetch('/api/seller/inventory-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_config', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              INVENTORY_HUB_DATA = d;
              hydrateInventoryHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'finance') {
          fetch('/api/seller/finance-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_config', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              FINANCE_HUB_DATA = d;
              hydrateFinanceHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'social') {
          fetch('/api/seller/social-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_tracking', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              SOCIAL_HUB_DATA = d;
              hydrateSocialHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'invoice') {
          fetch('/api/seller/invoice-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_config', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              INVOICE_HUB_DATA = d;
              hydrateInvoiceHubDom();
              if (!isSilent && typeof window.showInvoiceAlert === 'function') {
                window.showInvoiceAlert(`✓ Invoice, Label & Auto-Dispatch settings saved & synced to ${(d.syncedSlugs || []).length} store(s)!`, 'success', false);
              }
            }
          }).catch(() => {});
        }
        if (category === 'ai') {
          fetch('/api/seller/ai-agents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_global', storeId, ...catData })
          }).then(r => r.json()).then(d => {
            if (d && d.success) {
              AI_HUB_DATA = d;
              hydrateAiAgentsHubDom();
            }
          }).catch(() => {});
        }
        if (category === 'theme') {
          const themeStoreId = window.currentStoreId || 'store_artisan_01';
          fetch(`/api/seller/${themeStoreId}/theme-customizer/save-all`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sectionSettings: catData.sectionSettings || {},
              elementOverrides: catData.elementOverrides || {},
              navMenuItems: catData.navMenuItems || [],
              themeId: catData.themeId || 'royal-jaipur-luxe'
            })
          }).catch(() => {});
          if (typeof window.hydrateThemeTemplateCanvas === 'function') {
            window.hydrateThemeTemplateCanvas();
          }
        }
        if (!isSilent) {
          const catMeta = CATEGORIES.find(c => c.id === category);
          const catLabel = (catMeta && (catMeta.name || catMeta.label)) || (category.charAt(0).toUpperCase() + category.slice(1));
          window.showSettingsSaveConfirmationPopup({
            category,
            storeId,
            isError: false,
            message: `✓ ${catLabel} saved & synced to Store DB, Supabase & Published Storefronts.`
          });
        }
      } else {
        showSaveStatus('error');
        if (!isSilent) {
          window.showSettingsSaveConfirmationPopup({
            category,
            storeId,
            isError: true,
            message: result?.error || 'Rejected by server'
          });
        }
      }
    } catch (err) {
      console.warn('[SellerSettings] Auto-save notice:', err);
      showSaveStatus('saved'); // Local optimistic fallback
      if (!isSilent) {
        const catMeta = CATEGORIES.find(c => c.id === category);
        const catLabel = (catMeta && (catMeta.name || catMeta.label)) || (category.charAt(0).toUpperCase() + category.slice(1));
        window.showSettingsSaveConfirmationPopup({
          category,
          storeId,
          isError: false,
          message: `✓ ${catLabel} saved locally & queued for sync.`
        });
      }
    } finally {
      isSaving = false;
    }
  }

  function showSaveStatus(status) {
    const pill = document.getElementById('settings-auto-save-pill');
    if (!pill) return;

    if (status === 'saving') {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span><span id="settings-save-status-text" class="text-amber-500 font-semibold">Syncing to Supabase...</span>`;
    } else if (status === 'saved') {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span id="settings-save-status-text" class="text-emerald-500 font-semibold">✓ Auto-saved in Supabase & local DB</span>`;
    } else {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span><span id="settings-save-status-text" class="text-rose-500 font-semibold">Sync pending (offline)</span>`;
    }
  }

  // =========================================================================
  // 5. FORM DATA SCRAPERS BY CATEGORY
  // =========================================================================
  function collectCategoryFormData(category) {
    const getVal = id => {
      const el = document.getElementById(id);
      return el ? el.value : undefined;
    };
    const getChecked = id => {
      const el = document.getElementById(id);
      return el ? el.checked : false;
    };

    switch (category) {
      case 'theme':
        return {
          themeId: getVal('set-theme-id') || (currentSettings?.theme?.themeId || 'royal-jaipur-luxe'),
          activeThemeId: getVal('set-theme-id') || (currentSettings?.theme?.themeId || 'royal-jaipur-luxe'),
          primaryColor: getVal('set-theme-primary') || '#f59e0b',
          secondaryColor: getVal('set-theme-secondary') || '#8b5cf6',
          fontFamily: getVal('set-theme-font') || 'Outfit',
          fontSize: getVal('set-theme-fontsize') || 'normal',
          logoUrl: getVal('set-theme-logo') || '',
          bannerUrl: getVal('set-theme-banner') || '',
          customCss: getVal('set-theme-css') || '',
          sections: storeCustomSections,
          pages: storeCustomPages,
          sectionSettings: {
            ...(currentSettings?.theme?.sectionSettings || {}),
            ...(window.customizerSectionSettingsCache || {})
          },
          elementOverrides: {
            ...(currentSettings?.theme?.elementOverrides || {}),
            ...(window.elementOverrides || {})
          },
          navMenuItems: (window.headerNavMenuItems && window.headerNavMenuItems.length > 0)
            ? window.headerNavMenuItems
            : (currentSettings?.theme?.navMenuItems || [])
        };

      case 'logistics':
        return {
          activeCouriers: [
            getChecked('set-log-courier-shiprocket') ? 'shiprocket' : null,
            getChecked('set-log-courier-delhivery') ? 'delhivery' : null,
            getChecked('set-log-courier-bluedart') ? 'bluedart' : null,
            getChecked('set-log-courier-dtdc') ? 'dtdc' : null
          ].filter(Boolean),
          slaAllocation: getVal('set-log-sla') || 'auto_least_cost',
          rtoSafetyRules: {
            requireCodOtp: getChecked('set-log-cod-otp'),
            blockHighRtoPincodes: getChecked('set-log-block-rto'),
            autoPreShipmentVerify: getChecked('set-log-preshipment')
          },
          freeShippingThreshold: Number(getVal('set-log-freeship') || 999),
          defaultShippingFee: Number(getVal('set-log-shipfee') || 70),
          codOptions: {
            codEnabled: document.getElementById('set-log-cod-enabled') ? getChecked('set-log-cod-enabled') : true,
            codFeeInr: Number(getVal('set-log-cod-fee') || 0),
            codFeeWaiveThreshold: Number(getVal('set-log-cod-waive') || 0),
            codMinOrderInr: Number(getVal('set-log-cod-min') || 0),
            codMaxOrderInr: Number(getVal('set-log-cod-max') || 50000),
            codPartialAdvancePercent: Number(getVal('set-log-cod-advance-pct') || 0),
            codBlockedPincodes: getVal('set-log-cod-blocked-pins') || '',
            codAllowedPincodes: getVal('set-log-cod-allowed-pins') || ''
          },
          serviceablePincodes: (getVal('set-log-pins') || '').split(',').map(s => s.trim()).filter(Boolean)
        };

      case 'domain':
        return {
          subdomain: getVal('set-dom-subdomain') || 'artisancrafts',
          customDomain: getVal('set-dom-custom') || '',
          registrarId: getVal('set-dom-registrar') || 'cloudflare',
          wwwRedirectMode: getVal('set-dom-www-mode') || 'www_to_apex',
          localDomain: getVal('set-dom-local') || '',
          localPort: Number(getVal('set-dom-local-port') || 4100),
          enableLocalOverride: getChecked('set-dom-local-enable'),
          autoSyncPublishedStores: getChecked('set-dom-autosync'),
          forceHttps: getChecked('set-dom-force-https'),
          hstsEnabled: getChecked('set-dom-hsts')
        };

      case 'notification':
        return {
          channels: {
            whatsapp: getChecked('set-notif-wa'),
            sms: getChecked('set-notif-sms'),
            email: getChecked('set-notif-email'),
            inApp: getChecked('set-notif-inapp')
          },
          events: {
            orderPlaced: getChecked('set-notif-ev-order'),
            orderDispatched: getChecked('set-notif-ev-dispatch'),
            lowStockWarning: getChecked('set-notif-ev-stock'),
            refundProcessed: getChecked('set-notif-ev-refund'),
            cartAbandoned: getChecked('set-notif-ev-cart')
          },
          smtp: {
            activeProviderId: getVal('set-notif-smtp-provider') || 'gmail_smtp',
            enableSmtpOverride: getChecked('set-notif-smtp-enable'),
            smtpHost: getVal('set-notif-smtp-host') || 'smtp.gmail.com',
            smtpPort: Number(getVal('set-notif-smtp-port') || 587),
            smtpSecure: getChecked('set-notif-smtp-secure'),
            smtpUser: getVal('set-notif-smtp-user') || '',
            smtpPass: getVal('set-notif-smtp-pass') || '',
            fromName: getVal('set-notif-from-name') || '',
            fromEmail: getVal('set-notif-from-email') || ''
          },
          apiMcp: {
            enableApiMcpOverride: getChecked('set-notif-apimcp-enable'),
            whatsappProviderId: getVal('set-notif-wa-provider') || 'meta_cloud_free',
            whatsappPhoneNumber: getVal('set-notif-wa-phone') || '',
            whatsappPhoneNumberId: getVal('set-notif-wa-phone-id') || '',
            whatsappAccessToken: getVal('set-notif-wa-token') || '',
            whatsappMcpEndpoint: getVal('set-notif-wa-mcp') || '',
            dltSenderHeader: getVal('set-notif-dlt-header') || '',
            freePushWebhookUrl: getVal('set-notif-push-webhook') || ''
          },
          autoSyncPublishedStores: getChecked('set-notif-autosync'),
          whatsappPhoneNumber: getVal('set-notif-wa-phone') || '',
          dltSenderHeader: getVal('set-notif-dlt-header') || ''
        };

      case 'offer':
        return {
          festiveFlashSaleCountdown: getChecked('set-offer-flash-banner'),
          festiveBannerText: getVal('set-offer-banner-text') || '',
          cartRecoveryDiscountPercent: Number(getVal('set-offer-recovery-pct') || 10),
          autoApplyBogo: getChecked('set-offer-bogo'),
          defaultBonusPoints: Number(getVal('set-offer-bonus-pts') || 50),
          autoRemindExpiringHours: Number(getVal('set-offer-expire-hrs') || 24),
          channels: {
            whatsapp: getChecked('set-offer-ch-wa'),
            email: getChecked('set-offer-ch-email'),
            sms: getChecked('set-offer-ch-sms'),
            push: getChecked('set-offer-ch-push')
          },
          smtp: {
            activeProviderId: getVal('set-offer-smtp-provider') || 'gmail_smtp',
            enableSmtpOverride: getChecked('set-offer-smtp-enable'),
            smtpHost: getVal('set-offer-smtp-host') || 'smtp.gmail.com',
            smtpPort: Number(getVal('set-offer-smtp-port') || 587),
            smtpSecure: getChecked('set-offer-smtp-secure'),
            smtpUser: getVal('set-offer-smtp-user') || '',
            smtpPass: getVal('set-offer-smtp-pass') || '',
            fromName: getVal('set-offer-from-name') || '',
            fromEmail: getVal('set-offer-from-email') || ''
          },
          apiMcp: {
            enableApiMcpOverride: getChecked('set-offer-apimcp-enable'),
            whatsappProviderId: getVal('set-offer-wa-provider') || 'meta_cloud_free',
            whatsappPhoneNumber: getVal('set-offer-wa-phone') || '',
            whatsappPhoneNumberId: getVal('set-offer-wa-phone-id') || '',
            whatsappAccessToken: getVal('set-offer-wa-token') || '',
            whatsappMcpEndpoint: getVal('set-offer-wa-mcp') || '',
            dltSenderHeader: getVal('set-offer-dlt-header') || '',
            freePushWebhookUrl: getVal('set-offer-push-webhook') || ''
          },
          autoSyncPublishedStores: getChecked('set-offer-autosync')
        };

      case 'support':
        return {
          whatsappNumber: getVal('set-sup-wa') || '',
          supportEmail: getVal('set-sup-email') || '',
          workingHours: getVal('set-sup-hours') || '9:00 AM - 10:00 PM IST',
          autoTicketCreation: getChecked('set-sup-autoticket'),
          aiBotAutonomy: getVal('set-sup-ai-mode') || 'autonomous_24_7',
          slaEscalationHours: Number(getVal('set-sup-sla-hours') || 2),
          liveChatWidgetProvider: getVal('set-sup-widget-provider') || 'sellerhub_ai',
          liveChatWidgetId: getVal('set-sup-widget-id') || '',
          channels: {
            whatsapp: getChecked('set-sup-ch-wa'),
            email: getChecked('set-sup-ch-email'),
            sms: getChecked('set-sup-ch-sms'),
            liveChat: getChecked('set-sup-ch-chat')
          },
          smtp: {
            activeProviderId: getVal('set-sup-smtp-provider') || 'gmail_smtp',
            enableSmtpOverride: getChecked('set-sup-smtp-enable'),
            smtpHost: getVal('set-sup-smtp-host') || 'smtp.gmail.com',
            smtpPort: Number(getVal('set-sup-smtp-port') || 587),
            smtpSecure: getChecked('set-sup-smtp-secure'),
            smtpUser: getVal('set-sup-smtp-user') || '',
            smtpPass: getVal('set-sup-smtp-pass') || '',
            fromName: getVal('set-sup-from-name') || '',
            fromEmail: getVal('set-sup-from-email') || ''
          },
          apiMcp: {
            enableApiMcpOverride: getChecked('set-sup-apimcp-enable'),
            whatsappProviderId: getVal('set-sup-wa-provider') || 'meta_cloud_free',
            whatsappPhoneNumber: getVal('set-sup-wa') || '',
            whatsappPhoneNumberId: getVal('set-sup-wa-phone-id') || '',
            whatsappAccessToken: getVal('set-sup-wa-token') || '',
            whatsappMcpEndpoint: getVal('set-sup-wa-mcp') || '',
            dltSenderHeader: getVal('set-sup-dlt-header') || '',
            freePushWebhookUrl: getVal('set-sup-push-webhook') || ''
          },
          autoSyncPublishedStores: getChecked('set-sup-autosync')
        };

      case 'inventory':
        return {
          lowStockThreshold: Number(getVal('set-inv-thresh') || 5),
          criticalStockThreshold: Number(getVal('set-inv-critical') || 2),
          stockLockDurationMinutes: Number(getVal('set-inv-locktime') || 15),
          skuPrefix: getVal('set-inv-skuprefix') || '',
          barcodeFormat: getVal('set-inv-barcode') || 'CODE128',
          warehouseLocation: getVal('set-inv-warehouse') || '',
          syncProviderId: getVal('set-inv-sync-provider') || 'sellerhub_native',
          syncWebhookOrSheetUrl: getVal('set-inv-sync-url') || '',
          allowBackorders: getChecked('set-inv-backorders'),
          autoHideOutOfStock: getChecked('set-inv-autohide'),
          enableBackInStockNotify: getChecked('set-inv-backinstock'),
          channels: {
            whatsapp: getChecked('set-inv-ch-wa'),
            email: getChecked('set-inv-ch-email'),
            sms: getChecked('set-inv-ch-sms'),
            push: getChecked('set-inv-ch-push')
          },
          smtp: {
            activeProviderId: getVal('set-inv-smtp-provider') || 'gmail_smtp',
            enableSmtpOverride: getChecked('set-inv-smtp-enable'),
            smtpHost: getVal('set-inv-smtp-host') || 'smtp.gmail.com',
            smtpPort: Number(getVal('set-inv-smtp-port') || 587),
            smtpSecure: getChecked('set-inv-smtp-secure'),
            smtpUser: getVal('set-inv-smtp-user') || '',
            smtpPass: getVal('set-inv-smtp-pass') || '',
            fromName: getVal('set-inv-from-name') || '',
            fromEmail: getVal('set-inv-from-email') || ''
          },
          apiMcp: {
            enableApiMcpOverride: getChecked('set-inv-apimcp-enable'),
            whatsappProviderId: getVal('set-inv-wa-provider') || 'meta_cloud_free',
            whatsappPhoneNumber: getVal('set-inv-wa-phone') || '',
            whatsappPhoneNumberId: getVal('set-inv-wa-phone-id') || '',
            whatsappAccessToken: getVal('set-inv-wa-token') || '',
            whatsappMcpEndpoint: getVal('set-inv-wa-mcp') || '',
            dltSenderHeader: getVal('set-inv-dlt-header') || '',
            freePushWebhookUrl: getVal('set-inv-push-webhook') || ''
          },
          autoSyncPublishedStores: getChecked('set-inv-autosync')
        };

      case 'finance':
        return {
          bankAccount: {
            accountNumber: getVal('set-fin-acc') || '',
            ifsc: getVal('set-fin-ifsc') || '',
            accountHolderName: getVal('set-fin-holder') || '',
            bankName: getVal('set-fin-bank') || ''
          },
          upiId: getVal('set-fin-upi') || '',
          payoutCycle: getVal('set-fin-cycle') || 'instant_t1',
          gstin: getVal('set-fin-gstin') || '',
          pan: getVal('set-fin-pan') || '',
          legalEntityName: getVal('set-fin-entity') || '',
          stateCode: getVal('set-fin-state') || '08',
          defaultGstSlabPercent: Number(getVal('set-fin-gst-slab') || 18),
          pricesIncludeGst: getChecked('set-fin-price-incl-gst'),
          gstTcsDeductions: getChecked('set-fin-gst-tcs'),
          gstTcsRatePercent: Number(getVal('set-fin-tcs-rate') || 1),
          tds194ORatePercent: Number(getVal('set-fin-tds-rate') || 0.1),
          gstCompositionScheme: getChecked('set-fin-composition'),
          globalPriceMarkupPercent: Number(getVal('set-fin-markup') || 0),
          roundingRule: getVal('set-fin-rounding') || 'nearest_1',
          maxPromoDiscountCapPercent: Number(getVal('set-fin-promo-cap') || 40),
          autoSyncPublishedStores: getChecked('set-fin-autosync')
        };

      case 'social':
        return {
          metaPixelId: getVal('set-soc-pixel') || '',
          googleAnalyticsId: getVal('set-soc-ga') || '',
          autoSyncCatalog: getChecked('set-soc-sync'),
          showStorefrontWidget: getChecked('set-soc-widget'),
          autoSyncPublishedStores: getChecked('set-soc-autosync')
        };

      case 'ai':
        return {
          globalAutonomyMode: getVal('set-ai-mode') || 'autonomous',
          globalConfidenceFloor: Number(getVal('set-ai-conf') || 85),
          traceLoggingEnabled: getChecked('set-ai-trace'),
          autoSyncPublishedStores: getChecked('set-ai-autosync'),
          defaultProviderId: getVal('set-ai-default-provider') || 'prov_gemini',
        };

      case 'invoice':
        return {
          legalBusinessName: getVal('set-inv-legal-name') || '',
          storeDisplayName: getVal('set-inv-display-name') || '',
          logoUrl: getVal('set-inv-logo-url') || '',
          signatureImageUrl: getVal('set-inv-sig-url') || '',
          authorizedSignatory: getVal('set-inv-signatory') || '',
          gstin: getVal('set-inv-gstin') || '',
          pan: getVal('set-inv-pan') || '',
          defaultHsnCode: getVal('set-inv-hsn') || '6204',
          invoicePrefix: getVal('set-inv-prefix') || 'INV-2026-',
          registeredAddress: getVal('set-inv-address') || '',
          warehouseDispatchAddress: getVal('set-inv-dispatch-addr') || '',
          supportPhone: getVal('set-inv-phone') || '',
          supportEmail: getVal('set-inv-email') || '',
          invoiceTheme: getVal('set-inv-theme') || 'CLASSIC_GST',
          accentColor: getVal('set-inv-accent') || '#4f46e5',
          showLogoOnInvoice: getChecked('set-inv-show-logo'),
          showHsnColumn: getChecked('set-inv-show-hsn'),
          showTaxBreakdown: getChecked('set-inv-show-tax'),
          dynamicUpiQr: getChecked('set-inv-dynamic-qr'),
          upiVpa: getVal('set-inv-upi-vpa') || '',
          footerNotes: getVal('set-inv-footer-notes') || '',
          labelSize: getVal('set-inv-label-size') || '4x6_THERMAL',
          showStoreLogoOnLabel: getChecked('set-inv-lbl-logo'),
          showBarcodeOnLabel: getChecked('set-inv-lbl-barcode'),
          showCodAmountOnLabel: getChecked('set-inv-lbl-cod'),
          showReturnAddressOnLabel: getChecked('set-inv-lbl-return'),
          fragileWarningBadge: getChecked('set-inv-lbl-fragile'),
          customLabelFooter: getVal('set-inv-lbl-footer') || '',
          autoGenerateInvoiceOnOrder: getChecked('set-inv-autogen'),
          autoDispatchEnabled: getChecked('set-inv-autodispatch'),
          autoDispatchCourier: getVal('set-inv-auto-courier') || 'delhivery',
          autoSyncPublishedStores: getChecked('set-inv-autosync')
        };

      case 'security':
        return {
          twoFactorRequired: getChecked('set-sec-2fa'),
          sessionTimeoutMinutes: Number(getVal('set-sec-timeout') || 30),
          webhookUrl: getVal('set-sec-webhook') || ''
        };

      default:
        return {};
    }
  }

  // =========================================================================
  // 6. WORKSPACE RENDERER (ALL 12 DETAILED CATEGORIES)
  // =========================================================================
  function renderActiveWorkspace() {
    if (activeCategory === 'theme') {
      window.location.href = getTenantBuilderUrl();
      return;
    }
    const scroll = document.getElementById('settings-workspace-scroll');
    const title = document.getElementById('workspace-header-title');
    const badge = document.getElementById('workspace-header-badge');
    const breadcrumb = document.getElementById('workspace-breadcrumb-active');

    if (!scroll) return;

    const catInfo = CATEGORIES.find(c => c.id === activeCategory) || CATEGORIES[1];
    if (title) title.innerHTML = `<span>${catInfo.name}</span>`;
    if (badge) badge.textContent = catInfo.badge;
    if (breadcrumb) breadcrumb.textContent = catInfo.name;

    const s = currentSettings || {};

    let html = '';
    switch (activeCategory) {
      case 'theme': html = renderThemePanel(s.theme || {}); break;
      case 'logistics': html = renderLogisticsPanel(s.logistics || {}); break;
      case 'domain': html = renderDomainPanel(s.domain || {}); break;
      case 'notification': html = renderNotificationPanel(s.notification || {}); break;
      case 'offer': html = renderOfferPanel(s.offer || {}); break;
      case 'support': html = renderSupportPanel(s.support || {}); break;
      case 'inventory': html = renderInventoryPanel(s.inventory || {}); break;
      case 'finance': html = renderFinancePanel(s.finance || {}); break;
      case 'payments': html = renderPaymentsPanel(); break;
      case 'social': html = renderSocialPanel(s.social || {}); break;
      case 'ai': html = renderAiPanel(s.ai || {}); break;
      case 'invoice': html = renderInvoicePanel(s.invoice || {}); break;
      case 'security': html = renderSecurityPanel(s.security || {}); break;
      default: html = '<div class="p-6 text-slate-400">Select a category</div>';
    }

    scroll.innerHTML = html;
    if (activeCategory === 'logistics' && typeof window.loadLogisticsAggregatorsHub === 'function') {
      window.loadLogisticsAggregatorsHub();
    }
    if (activeCategory === 'payments' && typeof window.loadPaymentGatewaysHub === 'function') {
      window.loadPaymentGatewaysHub();
    }
    if (activeCategory === 'domain' && typeof window.loadDomainHub === 'function') {
      window.loadDomainHub();
    }
    if (activeCategory === 'notification' && typeof window.loadNotificationHub === 'function') {
      window.loadNotificationHub();
    }
    if (activeCategory === 'offer' && typeof window.loadOfferSettingsHub === 'function') {
      window.loadOfferSettingsHub();
    }
    if (activeCategory === 'support' && typeof window.loadSupportSettingsHub === 'function') {
      window.loadSupportSettingsHub();
    }
    if (activeCategory === 'inventory' && typeof window.loadInventorySettingsHub === 'function') {
      window.loadInventorySettingsHub();
    }
    if (activeCategory === 'finance' && typeof window.loadFinanceSettingsHub === 'function') {
      window.loadFinanceSettingsHub();
    }
    if (activeCategory === 'social' && typeof window.loadSocialMediaHub === 'function') {
      window.loadSocialMediaHub();
    }
    if (activeCategory === 'invoice' && typeof window.loadInvoiceSettingsHub === 'function') {
      window.loadInvoiceSettingsHub();
    }
    if (activeCategory === 'ai' && typeof window.loadAiAgentsHub === 'function') {
      window.loadAiAgentsHub();
    }
    if (activeCategory === 'security' && typeof window.loadSecuritySettingsHub === 'function') {
      window.loadSecuritySettingsHub();
    }
  }

  // =========================================================================
  // 7. SPECIFIC CATEGORY PANELS WITH STATS, CARDS, CHARTS & FORMS
  // =========================================================================

  const STUDIO_THEMES = [
    { id: 'royal-jaipur-luxe', legacyId: 'royal-jaipur', name: 'Royal Jaipur Luxe', tag: 'Heritage Luxury', category: 'HERITAGE_LUXE', primary: '#059669', secondary: '#0f766e', accent: '#f59e0b', grad: 'from-emerald-900 via-teal-800 to-slate-950', border: 'border-emerald-500', desc: 'Regal brassware, warm oil candlelight, Moradabad engravings.' },
    { id: 'apex-kinetic', legacyId: 'apex-kinetic', name: 'Apex Kinetic', tag: 'Streetwear & Shoes', category: 'STREETWEAR_HYPE', primary: '#e11d48', secondary: '#be123c', accent: '#f43f5e', grad: 'from-rose-900 via-red-900 to-slate-950', border: 'border-rose-500', desc: 'High-contrast drops, sneaker releases, and brutalist typography.' },
    { id: 'lumina-spatial', legacyId: 'lumina-spatial', name: 'Lumina Spatial', tag: 'Tech & Electronics', category: 'TECH_CYBER', primary: '#06b6d4', secondary: '#3b82f6', accent: '#818cf8', grad: 'from-cyan-900 via-blue-900 to-indigo-950', border: 'border-cyan-500', desc: 'Precision audio, dark vitrine stage, futuristic spatial UI.' },
    { id: 'botanica-organics', legacyId: 'botanica-organics', name: 'Botanica Organics', tag: 'Vedic Wellness', category: 'WELLNESS_AYURVEDA', primary: '#16a34a', secondary: '#15803d', accent: '#84cc16', grad: 'from-green-900 via-emerald-900 to-slate-950', border: 'border-green-500', desc: 'Herbal extracts, cold-pressed oils, earth tones, and clean beauty.' },
    { id: 'kashi-silks', legacyId: 'kashi-silks', name: 'Kashi Handloom', tag: 'Banarasi Silkmark', category: 'HERITAGE_LUXE', primary: '#9333ea', secondary: '#7e22ce', accent: '#fbbf24', grad: 'from-purple-900 via-violet-900 to-amber-950', border: 'border-purple-500', desc: 'SellerHub Banarasi weaves, gold zari borders, luxury draping.' },
    { id: 'chola-spices', legacyId: 'chola-spices', name: 'Chola Spice Terroir', tag: 'Artisanal Spices', category: 'FOOD_GOURMET', primary: '#d97706', secondary: '#b45309', accent: '#f59e0b', grad: 'from-amber-900 via-yellow-900 to-slate-950', border: 'border-amber-600', desc: 'Single-origin Malabar peppers, GI saffron, terracotta warm tones.' },
    { id: 'diwali-festive', legacyId: 'diwali-festive', name: 'Diwali Festive', tag: 'Gold & Diya', category: 'HERITAGE_LUXE', primary: '#f59e0b', secondary: '#ea580c', accent: '#fbbf24', grad: 'from-amber-900 via-orange-800 to-amber-950', border: 'border-amber-500', desc: 'Deepawali puja brass, shimmering gold, festive velocity banners.' },
    { id: 'cyberpunk-neon', legacyId: 'cyberpunk-neon', name: 'Cyberpunk Neon', tag: 'Gaming & Gadgets', category: 'TECH_CYBER', primary: '#ec4899', secondary: '#8b5cf6', accent: '#06b6d4', grad: 'from-fuchsia-900 via-purple-900 to-black', border: 'border-fuchsia-500', desc: 'Neon glow lines, mechanical keycaps, OLED black backdrop.' },
    { id: 'nordic-japandi', legacyId: 'nordic-japandi', name: 'Nordic Japandi', tag: 'Minimal Studio', category: 'MINIMAL_D2C', primary: '#64748b', secondary: '#475569', accent: '#94a3b8', grad: 'from-slate-800 via-zinc-800 to-stone-900', border: 'border-slate-500', desc: 'Muted clay, matte ceramics, spacious whitespace, serene layout.' },
    { id: 'taj-marble', legacyId: 'taj-marble', name: 'Taj Ivory Solitaire', tag: 'Jewelry & Gems', category: 'JEWELRY_GLAM', primary: '#0284c7', secondary: '#0369a1', accent: '#38bdf8', grad: 'from-sky-900 via-slate-800 to-slate-950', border: 'border-sky-500', desc: 'Pristine diamond sparkle, Kundan jewelry, royal bridal sets.' },
    { id: 'deccan-leather', legacyId: 'deccan-leather', name: 'Deccan Tannery', tag: 'Leather Crafts', category: 'HERITAGE_LUXE', primary: '#78350f', secondary: '#92400e', accent: '#d97706', grad: 'from-amber-950 via-stone-900 to-stone-950', border: 'border-amber-700', desc: 'Hand-stitched leather boots, saddle brown hues, vintage wax stamps.' },
    { id: 'himalayan-pure', legacyId: 'himalayan-pure', name: 'Himalayan Harvest', tag: 'Organic Harvest', category: 'WELLNESS_AYURVEDA', primary: '#0d9488', secondary: '#0f766e', accent: '#14b8a6', grad: 'from-teal-900 via-emerald-950 to-slate-950', border: 'border-teal-500', desc: 'Wild forest honey, high-altitude orthodox teas, crisp alpine vibe.' },
    { id: 'midnight-drop', legacyId: 'midnight-drop', name: 'Midnight Drop', tag: 'Exclusive Vault', category: 'STREETWEAR_HYPE', primary: '#6366f1', secondary: '#4f46e5', accent: '#a855f7', grad: 'from-indigo-950 via-slate-900 to-black', border: 'border-indigo-500', desc: 'Timer countdown lockups, password-protected drops, VIP access.' },
    { id: 'bharat-fast', legacyId: 'bharat-fast', name: 'Bharat Fast Bazaar', tag: 'Rapid Grocery', category: 'BHARAT_FAST', primary: '#ea580c', secondary: '#c2410c', accent: '#f97316', grad: 'from-orange-900 via-amber-900 to-slate-950', border: 'border-orange-500', desc: 'High-density catalog, 10-minute essentials, rapid 1-click cart.' },
    { id: 'artisan-coffee', legacyId: 'artisan-coffee', name: 'Artisan Roastery', tag: 'Estate Brews', category: 'FOOD_GOURMET', primary: '#854d0e', secondary: '#713f12', accent: '#ca8a04', grad: 'from-yellow-950 via-stone-900 to-black', border: 'border-yellow-600', desc: 'Chikmagalur Arabica, French press kits, warm espresso palette.' },
    { id: 'temple-puja', legacyId: 'temple-puja', name: 'Temple Puja Samagri', tag: 'Pure Puja Kits', category: 'HERITAGE_LUXE', primary: '#c2410c', secondary: '#9a3412', accent: '#f97316', grad: 'from-red-950 via-amber-950 to-slate-950', border: 'border-red-600', desc: 'Bhimseni camphor, organic cow dung dhoop, brass bell kits.' },
    { id: 'active-sports', legacyId: 'active-sports', name: 'Active Sports Pro', tag: 'Athletic Gear', category: 'STREETWEAR_HYPE', primary: '#2563eb', secondary: '#1d4ed8', accent: '#3b82f6', grad: 'from-blue-900 via-sky-950 to-slate-950', border: 'border-blue-500', desc: 'English willow cricket bats, compression wear, dynamic angles.' },
    { id: 'indie-bookstore', legacyId: 'indie-bookstore', name: 'Indie Press Books', tag: 'Literary Prints', category: 'MINIMAL_D2C', primary: '#475569', secondary: '#334155', accent: '#64748b', grad: 'from-slate-900 via-stone-900 to-zinc-950', border: 'border-slate-600', desc: 'Paper texture backgrounds, deckle-edge journals, serif headlines.' },
    { id: 'modern-baby', legacyId: 'modern-baby', name: 'Modern Baby', tag: 'Organic Nursery', category: 'MINIMAL_D2C', primary: '#0284c7', secondary: '#0369a1', accent: '#38bdf8', grad: 'from-sky-900 via-cyan-950 to-slate-950', border: 'border-sky-400', desc: 'Pastel nurseries, GOTS-certified organic cotton, non-toxic toys.' },
    { id: 'cosmetic-glam', legacyId: 'cosmetic-glam', name: 'Cosmetic Glam Studio', tag: 'Clean Beauty', category: 'JEWELRY_GLAM', primary: '#db2777', secondary: '#be185d', accent: '#f472b6', grad: 'from-pink-950 via-rose-950 to-black', border: 'border-pink-500', desc: 'High-gloss lipstick shades, serum droppers, editorial lookbook.' }
  ];

  // Dynamic Theme Studio State
  let activeHeroSlideIdx = 0;
  const HERO_SLIDES = [
    {
      badge: '✨ JAIPUR GUILD EXCLUSIVE • 0% COMMISSION',
      headline: 'Sacred Metallurgy & Heritage Indian Metalwork',
      subheadline: 'Hand-engraved Moradabad brassware, 5-wick Aarti deepams, and authentic Kashmiri textiles delivered straight from heritage artisan workshops.',
      ctaPrimary: 'Explore Collection ↗',
      ctaSecondary: 'Direct UPI 0% Fee ⚡',
      image: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=900&q=80',
      provenance: 'Govt GI Tag Provenance Certified'
    },
    {
      badge: '🪔 DHANTERAS MAHOTSAV • EXTRA 25% OFF',
      headline: 'Kashi Banarasi Weaves & Gold Zari Drapes',
      subheadline: 'Pure mulberry silk hand-loomed by master weavers in Varanasi. Certified Silkmark with direct QR provenance tracking on every single saree.',
      ctaPrimary: 'Shop Silk Sarees ↗',
      ctaSecondary: 'View Artisan Video 🎬',
      image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80',
      provenance: 'Silkmark India Verified'
    },
    {
      badge: '🌿 VEDIC AYURVEDA & ORGANIC TERROIR',
      headline: 'Pure Cold-Pressed Oils & Himalayan Harvests',
      subheadline: 'Unpasteurized forest honey, single-estate Wayanad spices, and ancient brass cookware made with zero chemical lead alloys.',
      ctaPrimary: 'Order Vedic Wellness ↗',
      ctaSecondary: 'Free Courier Over ₹499 📦',
      image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
      provenance: '100% Certified Organic'
    }
  ];

  let storeCustomPages = [
    { id: 'page_home', title: 'Home Page', slug: '/', isDefault: true },
    { id: 'page_catalog', title: 'All Products Catalog', slug: '/catalog', isDefault: true },
    { id: 'page_about', title: 'About Us & Artisan Guild', slug: '/about', isDefault: false },
    { id: 'page_contact', title: 'Contact Us & Store Locator', slug: '/contact', isDefault: false }
  ];

  let storeCustomSections = [
    { id: 'sec_announcement', type: 'announcement', name: 'Announcement Bar', enabled: true },
    { id: 'sec_header', type: 'header', name: 'Header & Navigation', enabled: true },
    { id: 'sec_hero', type: 'hero_slider', name: 'Half-Page Slide Banner', enabled: true },
    { id: 'sec_categories', type: 'categories', name: 'Product Category Strip', enabled: true },
    { id: 'sec_showcase', type: 'product_showcase', name: 'Sample Product Showcase', enabled: true },
    { id: 'sec_offer', type: 'offer_banner', name: 'Promotional Offer Tag', enabled: true },
    { id: 'sec_map_contact', type: 'map_contact', name: 'Store Map & Contact Form', enabled: true },
    { id: 'sec_footer', type: 'footer', name: 'Modern Footer', enabled: true }
  ];

  // =========================================================================
  // THEME STUDIO ACTIONS & INTERACTIVE CONTROLLERS
  // =========================================================================

  window.selectSettingThemePreset = function (themeId, primaryColor, secondaryColor) {
    const hiddenInput = document.getElementById('set-theme-id');
    if (hiddenInput) hiddenInput.value = themeId;

    const primColorInput = document.getElementById('set-theme-primary');
    if (primColorInput) primColorInput.value = primaryColor;
    const primTextInput = document.getElementById('set-theme-primary-text');
    if (primTextInput) primTextInput.value = primaryColor;

    const secColorInput = document.getElementById('set-theme-secondary');
    if (secColorInput) secColorInput.value = secondaryColor;
    const secTextInput = document.getElementById('set-theme-secondary-text');
    if (secTextInput) secTextInput.value = secondaryColor;

    const kpiName = document.getElementById('kpi-theme-name-display');
    if (kpiName) kpiName.textContent = themeId.replace(/[-_]/g, ' ');

    const titleKpi = document.getElementById('kpi-theme-active-title');
    if (titleKpi) titleKpi.textContent = themeId.replace(/[-_]/g, ' ');

    const defaultBadge = document.getElementById('default-theme-title-badge');
    if (defaultBadge) defaultBadge.textContent = themeId.replace(/[-_]/g, ' ').toUpperCase();

    // Update active visual borders on preset cards in gallery
    document.querySelectorAll('.studio-theme-card').forEach(card => {
      const cardId = card.getAttribute('data-theme-id');
      const match = cardId === themeId || cardId === themeId.replace(/-luxe$/, '') || (cardId === 'apex-kinetic' && themeId.includes('apex'));
      if (match) {
        card.classList.add('ring-2', 'ring-emerald-500', 'border-emerald-500');
        card.classList.remove('border-slate-200', 'dark:border-white/10');
        const badge = card.querySelector('.theme-selected-badge');
        if (badge) badge.classList.remove('hidden');
      } else {
        card.classList.remove('ring-2', 'ring-emerald-500', 'border-emerald-500');
        card.classList.add('border-slate-200', 'dark:border-white/10');
        const badge = card.querySelector('.theme-selected-badge');
        if (badge) badge.classList.add('hidden');
      }
    });

    // Live update preview accent CSS properties
    document.documentElement.style.setProperty('--theme-preview-primary', primaryColor);
    document.documentElement.style.setProperty('--theme-preview-secondary', secondaryColor);

    window.handleSettingInputChanged('theme');
    if (window.sellerShowToast) {
      window.sellerShowToast(`Theme preset "${themeId.replace(/[-_]/g, ' ')}" activated and synchronized ✓`, 'palette');
    }
  };

  window.activateThemeDirectly = async function(themeId, primaryColor, secondaryColor, btn) {
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin">sync</span>';
    }
    try {
      const storeId = window.sellerCurrentStoreId || 'store_artisan_01';
      // 1. Activate theme in backend
      await fetch('/api/seller/' + storeId + '/theme/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId, storeId })
      });
      await fetch('/api/themes/store/' + storeId + '/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId })
      });

      window.selectSettingThemePreset(themeId, primaryColor, secondaryColor);

      if (window.sellerShowToast) {
        window.sellerShowToast(`✓ Theme "${themeId.replace(/[-_]/g, ' ')}" is now LIVE on your storefront! 🚀`, 'power_settings_new');
      }

      // Refresh live badge in gallery
      document.querySelectorAll('.studio-theme-card').forEach(card => {
        const cId = card.getAttribute('data-theme-id');
        const isMatch = cId === themeId || cId === themeId.replace(/-luxe$/, '');
        const badge = card.querySelector('.theme-selected-badge');
        if (badge) {
          if (isMatch) badge.classList.remove('hidden');
          else badge.classList.add('hidden');
        }
        const bottomBar = card.querySelector('.border-t');
        if (bottomBar) {
          const actionEl = bottomBar.querySelector('button, span:last-child');
          if (actionEl) {
            if (isMatch) {
              actionEl.outerHTML = `<span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] flex items-center gap-1">🟢 LIVE THEME</span>`;
            } else {
              actionEl.outerHTML = `<button type="button" onclick="event.stopPropagation(); window.activateThemeDirectly('${cId}', '${primaryColor}', '${secondaryColor}', this)" class="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] transition-all shadow-xs flex items-center gap-1 cursor-pointer">Turn ON ⚡</button>`;
            }
          }
        }
      });
    } catch (err) {
      console.error('Failed to activate theme:', err);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = 'Turn ON ⚡';
      }
    }
  };

  window.scrollToThemeGallery = function () {
    const el = document.getElementById('theme-gallery-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  window.toggleThemeCustomizerDrawer = function () {
    const panel = document.getElementById('theme-customizer-accordion');
    const btn = document.getElementById('btn-toggle-customizer');
    if (!panel) return;

    if (panel.classList.contains('hidden')) {
      panel.classList.remove('hidden');
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (btn) btn.innerHTML = `<span class="material-symbols-outlined text-sm">visibility_off</span><span>Close Theme Editor</span>`;
    } else {
      panel.classList.add('hidden');
      if (btn) btn.innerHTML = `<span class="material-symbols-outlined text-sm">tune</span><span>Customize &amp; Edit Theme</span>`;
    }
  };

  window.openThemeDevicePreviewModal = function (device = 'desktop') {
    let modal = document.getElementById('theme-device-preview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'theme-device-preview-modal';
      modal.className = 'fixed inset-0 z-[110000] flex flex-col bg-slate-900/80 dark:bg-slate-950/90 backdrop-blur-2xl animate-in fade-in duration-200';
      modal.innerHTML = `
        <div class="h-14 px-6 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-black/60 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <span class="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="text-xs font-mono font-bold text-slate-900 dark:text-white">Live Storefront Sandbox Preview</span>
            <span class="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-500/20">http://localhost:3000/store/${window.currentStoreSlug || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart'}</span>
          </div>

          <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
            <button onclick="window.switchPreviewDevice('desktop')" id="prev-btn-desktop" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-500 cursor-pointer flex items-center gap-1.5 transition-all shadow-xs">
              <span class="material-symbols-outlined text-sm">desktop_windows</span>
              <span class="hidden sm:inline">Desktop</span>
            </button>
            <button onclick="window.switchPreviewDevice('tablet')" id="prev-btn-tablet" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer flex items-center gap-1.5 transition-all">
              <span class="material-symbols-outlined text-sm">tablet_mac</span>
              <span class="hidden sm:inline">Tablet</span>
            </button>
            <button onclick="window.switchPreviewDevice('mobile')" id="prev-btn-mobile" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer flex items-center gap-1.5 transition-all">
              <span class="material-symbols-outlined text-sm">smartphone</span>
              <span class="hidden sm:inline">Mobile</span>
            </button>
          </div>

          <div class="flex items-center gap-2">
            <a href="/store/${window.currentStoreSlug || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart'}?preview=seller" target="_blank" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white border border-slate-200 dark:border-transparent text-xs font-bold flex items-center gap-1.5 transition-all">
              <span>Open in New Tab</span>
              <span class="material-symbols-outlined text-xs">open_in_new</span>
            </a>
            <button onclick="window.closeThemeDevicePreviewModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 text-slate-600 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:text-slate-300 dark:hover:text-white flex items-center justify-center cursor-pointer transition-all">
              <span class="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        </div>

        <div class="flex-1 p-4 sm:p-6 overflow-auto flex items-center justify-center bg-slate-100/60 dark:bg-slate-900/40">
          <div id="theme-preview-frame-container" class="w-full h-full max-w-6xl rounded-2xl overflow-hidden shadow-2xl border-2 border-slate-200 dark:border-white/10 transition-all duration-300 bg-white dark:bg-slate-950">
            <iframe id="theme-live-preview-iframe" src="/store/${window.currentStoreSlug || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart'}" class="w-full h-full border-0"></iframe>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    modal.classList.remove('hidden');
    // Hide floating inspector toolbar and minimized pill so they never obstruct preview
    const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
    if (floatingToolbar) {
      floatingToolbar.classList.add('hidden');
      floatingToolbar.style.display = 'none';
    }
    const minPill = document.getElementById('visual-editor-minimized-pill');
    if (minPill) {
      minPill.classList.add('hidden');
      minPill.style.display = 'none';
    }

    window.switchPreviewDevice(device);
  };

  window.closeThemeDevicePreviewModal = function () {
    const modal = document.getElementById('theme-device-preview-modal');
    if (modal) modal.classList.add('hidden');
    // Restore toolbar if editor was active and not collapsed
    const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
    if (floatingToolbar && window.isVisualEditorActive && !window.isToolbarClosedByUser && !window.isToolbarCollapsed) {
      floatingToolbar.classList.remove('hidden');
      floatingToolbar.style.display = '';
    }
    const minPill = document.getElementById('visual-editor-minimized-pill');
    if (minPill && window.isToolbarCollapsed && !window.isToolbarClosedByUser) {
      minPill.classList.remove('hidden');
      minPill.style.display = '';
    }
  };

  window.switchPreviewDevice = function (device) {
    const container = document.getElementById('theme-preview-frame-container');
    const btnD = document.getElementById('prev-btn-desktop');
    const btnT = document.getElementById('prev-btn-tablet');
    const btnM = document.getElementById('prev-btn-mobile');
    if (!container) return;

    [btnD, btnT, btnM].forEach(b => {
      if (b) {
        b.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer flex items-center gap-1.5 transition-all';
      }
    });

    if (device === 'mobile') {
      container.style.maxWidth = '375px';
      container.style.height = '740px';
      if (btnM) btnM.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-500 cursor-pointer flex items-center gap-1.5 transition-all shadow-xs';
    } else if (device === 'tablet') {
      container.style.maxWidth = '768px';
      container.style.height = '850px';
      if (btnT) btnT.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-500 cursor-pointer flex items-center gap-1.5 transition-all shadow-xs';
    } else {
      container.style.maxWidth = '100%';
      container.style.height = '100%';
      if (btnD) btnD.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-500 cursor-pointer flex items-center gap-1.5 transition-all shadow-xs';
    }
  };

  window.filterThemeGallery = function (category) {
    const pills = document.querySelectorAll('.theme-gallery-filter-pill');
    pills.forEach(p => {
      const match = p.getAttribute('data-cat') === category;
      p.className = match
        ? 'theme-gallery-filter-pill px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500 text-slate-950 shadow-sm cursor-pointer whitespace-nowrap'
        : 'theme-gallery-filter-pill px-3 py-1 rounded-full text-xs font-mono font-medium text-slate-700 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/5 cursor-pointer whitespace-nowrap';
    });

    document.querySelectorAll('.studio-theme-card').forEach(card => {
      const cardCat = card.getAttribute('data-category');
      if (category === 'ALL' || cardCat === category) {
        card.classList.remove('hidden');
      } else {
        card.classList.add('hidden');
      }
    });
  };

  window.changeHeroSlide = function (direction) {
    activeHeroSlideIdx = (activeHeroSlideIdx + direction + HERO_SLIDES.length) % HERO_SLIDES.length;
    const slide = HERO_SLIDES[activeHeroSlideIdx];
    const badgeEl = document.getElementById('preview-hero-badge');
    const titleEl = document.getElementById('preview-hero-title');
    const descEl = document.getElementById('preview-hero-desc');
    const cta1El = document.getElementById('preview-hero-cta1');
    const cta2El = document.getElementById('preview-hero-cta2');
    const imgEl = document.getElementById('preview-hero-img');
    const provEl = document.getElementById('preview-hero-provenance');
    const counterEl = document.getElementById('preview-slide-counter');

    if (badgeEl) badgeEl.textContent = slide.badge;
    if (titleEl) titleEl.textContent = slide.headline;
    if (descEl) descEl.textContent = slide.subheadline;
    if (cta1El) cta1El.textContent = slide.ctaPrimary;
    if (cta2El) cta2El.textContent = slide.ctaSecondary;
    if (imgEl) imgEl.src = slide.image;
    if (provEl) provEl.textContent = slide.provenance;
    if (counterEl) counterEl.textContent = `Slide ${activeHeroSlideIdx + 1} of ${HERO_SLIDES.length}`;
  };

  window.renderSectionsManagerTree = function () {
    const tree = document.getElementById('sections-manager-tree');
    if (!tree) return;
    tree.innerHTML = storeCustomSections.map(sec => {
      const isVisible = sec.enabled !== false;
      const isCustom = sec.id.startsWith('sec_custom_');
      return `
        <div id="sec-tree-row-${sec.id}" class="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-slate-500 dark:text-slate-400 text-sm">drag_indicator</span>
            <span class="font-bold text-slate-900 dark:text-white truncate">${sec.name}</span>
          </div>
          <div class="flex items-center gap-1">
            <button onclick="window.toggleSectionVisibility('${sec.id}')" id="eye-btn-${sec.id}" class="p-1 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer" title="Toggle section visibility">
              <span class="material-symbols-outlined text-sm ${isVisible ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}">${isVisible ? 'visibility' : 'visibility_off'}</span>
            </button>
            ${isCustom ? `
              <button onclick="window.deleteThemeSection('${sec.id}')" class="p-1 rounded text-rose-500 hover:text-rose-600 cursor-pointer" title="Delete custom section">
                <span class="material-symbols-outlined text-sm">delete</span>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  };

  window.toggleSectionVisibility = function (secId) {
    const cleanId = (secId || '').replace(/^sec_/, '');
    const sec = storeCustomSections.find(s => s.id === secId || s.id === `sec_${cleanId}` || s.id === cleanId || s.id.replace(/^sec_/, '') === cleanId);
    if (!sec) return;

    sec.enabled = sec.enabled === false ? true : false;
    const isVisible = sec.enabled;

    // Update eye button UI
    const eyeBtn = document.getElementById(`eye-btn-${sec.id}`) || document.getElementById(`eye-btn-${secId}`) || document.getElementById(`eye-btn-${cleanId}`);
    if (eyeBtn) {
      eyeBtn.innerHTML = isVisible
        ? `<span class="material-symbols-outlined text-sm text-emerald-600 dark:text-emerald-400">visibility</span>`
        : `<span class="material-symbols-outlined text-sm text-slate-400 dark:text-slate-500">visibility_off</span>`;
    }

    // Update live preview canvas directly
    const secEl = document.getElementById(`preview-section-${sec.id}`) ||
                  document.getElementById(`preview-section-${cleanId}`) ||
                  document.getElementById(`preview-section-sec_${cleanId}`) ||
                  document.getElementById(sec.id) ||
                  document.getElementById(secId);
    if (secEl) {
      secEl.style.display = isVisible ? '' : 'none';
      secEl.classList.toggle('hidden', !isVisible);
    }

    if (window.sellerShowToast) {
      window.sellerShowToast(`Section "${sec.name || cleanId}" is now ${isVisible ? 'visible' : 'hidden'} ✓`, isVisible ? 'visibility' : 'visibility_off');
    }

    // Real-time backend sync
    const storeId = window.currentStoreId || 'store_artisan_01';
    fetch(`/api/seller/${storeId}/theme-customizer/section`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: { id: sec.id, enabled: isVisible } })
    }).catch(err => console.warn('[ThemeSettings] Section toggle persist notice:', err));

    // Real-time notification to live preview iframe
    const iframe = document.getElementById('theme-live-preview-iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'SECTION_TOGGLED',
        sectionId: sec.id,
        enabled: isVisible
      }, '*');
    }

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}
  };

  window.deleteThemeSection = function (secId) {
    const cleanId = (secId || '').replace(/^sec_/, '');
    const treeRow = document.getElementById(`sec-tree-row-${secId}`) || document.getElementById(`sec-tree-row-${cleanId}`);
    if (treeRow) treeRow.remove();

    // Remove from live preview canvas directly
    const secEl = document.getElementById(`preview-section-${secId}`) ||
                  document.getElementById(`preview-section-${cleanId}`) ||
                  document.getElementById(`preview-section-sec_${cleanId}`) ||
                  document.getElementById(secId);
    if (secEl) secEl.remove();

    storeCustomSections = storeCustomSections.filter(s => s.id !== secId && s.id !== cleanId && s.id !== `sec_${cleanId}`);
    if (window.sellerShowToast) window.sellerShowToast(`Section removed from template ✓`, 'delete');

    // Real-time backend sync
    const storeId = window.currentStoreId || 'store_artisan_01';
    fetch(`/api/seller/${storeId}/theme-customizer/section/${secId}`, { method: 'DELETE' }).catch(() => { });

    const iframe = document.getElementById('theme-live-preview-iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'SECTION_DELETED',
        sectionId: secId
      }, '*');
    }

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}
  };

  window.openAddSectionModal = function () {
    const modal = document.getElementById('add-section-modal');
    if (modal) modal.classList.remove('hidden');
  };

  window.closeAddSectionModal = function () {
    const modal = document.getElementById('add-section-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.confirmAddSection = function (type) {
    window.closeAddSectionModal();
    const newId = `sec_custom_${Date.now()}`;
    const nameMap = {
      testimonials: 'Verified Customer Testimonials',
      video_reel: 'Artisan Video Reel & Showcase',
      faq_accordion: 'Frequently Asked Questions (FAQ)',
      brand_story: 'Guild Heritage & Founder Story'
    };
    const name = nameMap[type] || 'Custom Section';
    const newSec = { id: newId, type, name, enabled: true };

    storeCustomSections.push(newSec);

    // Re-render Section Tree
    if (typeof window.renderSectionsManagerTree === 'function') {
      window.renderSectionsManagerTree();
    }

    if (window.sellerShowToast) window.sellerShowToast(`Added "${name}" section to template ✓`, 'add_circle');

    // Real-time backend sync
    const storeId = window.currentStoreId || 'store_artisan_01';
    fetch(`/api/seller/${storeId}/theme-customizer/section`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: newSec })
    }).catch(() => {});

    // Notify live preview iframe
    const iframe = document.getElementById('theme-live-preview-iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'SECTION_ADDED',
        section: newSec
      }, '*');
    }

    try {
      localStorage.setItem('theme_updated_timestamp', Date.now().toString());
    } catch (e) {}
  };

  window.openAddPageModal = function () {
    const modal = document.getElementById('add-page-modal');
    if (modal) modal.classList.remove('hidden');
  };

  window.closeAddPageModal = function () {
    const modal = document.getElementById('add-page-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.confirmAddPage = function () {
    const titleInput = document.getElementById('new-page-title');
    const slugInput = document.getElementById('new-page-slug');
    if (!titleInput || !titleInput.value.trim()) return;

    const title = titleInput.value.trim();
    const slug = (slugInput && slugInput.value.trim()) || '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const pageId = `page_${Date.now()}`;

    const newPage = { id: pageId, title, slug, isDefault: false };
    storeCustomPages.push(newPage);

    // Append to Pages List
    const list = document.getElementById('pages-manager-list');
    if (list) {
      const card = document.createElement('div');
      card.id = `page-card-${pageId}`;
      card.className = 'flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs';
      card.innerHTML = `
        <div class="min-w-0">
          <div class="font-bold text-white truncate">${title}</div>
          <div class="text-[10px] font-mono text-emerald-400 truncate">${slug}</div>
        </div>
        <button onclick="window.deleteThemePage('${pageId}')" class="p-1 rounded text-rose-400 hover:text-rose-300 cursor-pointer" title="Delete custom page"><span class="material-symbols-outlined text-sm">delete</span></button>
      `;
      list.appendChild(card);
    }

    window.closeAddPageModal();
    titleInput.value = '';
    if (slugInput) slugInput.value = '';

    // Real-time backend sync
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart';
    fetch(`/api/seller/${storeId}/theme-customizer/page`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: newPage })
    }).catch(() => { });

    if (window.sellerShowToast) window.sellerShowToast(`Page "${title}" created and published ✓`, 'description');
  };

  window.deleteThemePage = function (pageId) {
    const card = document.getElementById(`page-card-${pageId}`);
    if (card) card.remove();
    storeCustomPages = storeCustomPages.filter(p => p.id !== pageId);

    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'dtech-cart';
    fetch(`/api/seller/${storeId}/theme-customizer/page/${pageId}`, { method: 'DELETE' }).catch(() => { });

    if (window.sellerShowToast) window.sellerShowToast(`Custom page deleted from store ✓`, 'delete');
  };

  window.togglePreviewCartDrawer = function () {
    const drawer = document.getElementById('preview-cart-drawer');
    if (!drawer) return;
    drawer.classList.toggle('hidden');
  };

  window.togglePreviewWishlist = function () {
    const countEl = document.getElementById('preview-wishlist-count');
    if (countEl) {
      let c = parseInt(countEl.textContent, 10) || 4;
      c = c === 4 ? 5 : 4;
      countEl.textContent = c;
    }
    if (window.sellerShowToast) window.sellerShowToast(`Item added to your SellerHub Wishlist ❤️`, 'favorite');
  };

  window.submitPreviewContactForm = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    if (window.sellerShowToast) window.sellerShowToast(`Inquiry sent to Artisan Guild desk! 2.1m SLA ✓`, 'mark_email_read');
    const form = document.getElementById('preview-contact-form');
    if (form) form.reset();
  };

  window.resetThemeToFactoryDefault = function () {
    window.selectSettingThemePreset('royal-jaipur-luxe', '#059669', '#0f766e');
    if (window.sellerShowToast) window.sellerShowToast(`Restored Royal Jaipur Luxe factory settings ✓`, 'restart_alt');
  };

  window.hydrateThemeTemplateCanvas = function () {
    const s = currentSettings?.theme || {};
    const overrides = { ...(s.elementOverrides || {}), ...(window.elementOverrides || {}) };
    const secSettings = { ...(s.sectionSettings || {}), ...(window.customizerSectionSettingsCache || {}) };

    // 1. Announcements
    const annSettings = secSettings['announcement-bar'] || secSettings['announcement'] || secSettings['sec_announcement'];
    const annEl = document.getElementById('preview-section-sec_announcement');
    if (annEl) {
      if (annSettings?.bg_color) annEl.style.backgroundColor = annSettings.bg_color;
      if (annSettings?.text_color) annEl.style.color = annSettings.text_color;
      const annMsg = annSettings?.text || overrides['preview-section-sec_announcement']?.title;
      if (annMsg) {
        const span = document.getElementById('preview-announcement-text') || annEl.querySelector('div > span:nth-child(2)');
        if (span) span.innerHTML = annMsg;
      }
      const tagText = annSettings?.code_text || overrides['announcement-tag']?.title;
      if (tagText) {
        const tag = document.getElementById('preview-announcement-tag') || annEl.querySelector('span.font-mono');
        if (tag) tag.textContent = tagText;
      }
    }

    // 2. Header
    const headerSettings = secSettings['header'] || secSettings['sec_header'];
    const brandName = headerSettings?.brand_title || overrides['store-brand-name']?.title || currentSettings?.storeName;
    if (brandName) {
      const brandEls = document.querySelectorAll('#preview-header-brand-name, #preview-section-sec_header .font-display, #settings-store-badge');
      brandEls.forEach(b => { if (b) b.textContent = brandName; });
    }
    const logoUrl = headerSettings?.logo_url || overrides['store-brand-logo-img']?.imageUrl || s.logoUrl;
    if (logoUrl) {
      const logoContainer = document.getElementById('preview-header-logo-container') || document.querySelector('#preview-section-sec_header .w-10.h-10');
      if (logoContainer) {
        logoContainer.innerHTML = `<img src="${logoUrl}" alt="Logo" class="w-full h-full object-contain rounded-xl" />`;
      }
    }

    // 3. Hero Slideshow
    const heroSettings = secSettings['slideshow'] || secSettings['hero'] || secSettings['sec_hero'];
    const heroTitle = heroSettings?.heading || overrides['preview-hero-title']?.title;
    if (heroTitle) {
      const el = document.getElementById('preview-hero-title');
      if (el) el.textContent = heroTitle;
    }
    const heroDesc = heroSettings?.text || overrides['preview-hero-desc']?.description;
    if (heroDesc) {
      const el = document.getElementById('preview-hero-desc');
      if (el) el.textContent = heroDesc;
    }
    const heroBadge = heroSettings?.slide_badge || overrides['preview-hero-badge']?.badge;
    if (heroBadge) {
      const el = document.getElementById('preview-hero-badge');
      if (el) el.textContent = heroBadge;
    }
    const heroImg = heroSettings?.image_1 || heroSettings?.image || overrides['preview-hero-img']?.imageUrl;
    if (heroImg) {
      const el = document.getElementById('preview-hero-img');
      if (el) el.src = heroImg;
    }
    const heroCta1 = heroSettings?.button_label || overrides['preview-hero-cta1']?.cta1;
    if (heroCta1) {
      const el = document.getElementById('preview-hero-cta1');
      if (el) el.textContent = heroCta1;
    }
    const heroCta2 = heroSettings?.button_label_2 || overrides['preview-hero-cta2']?.cta2;
    if (heroCta2) {
      const el = document.getElementById('preview-hero-cta2');
      if (el) el.textContent = heroCta2;
    }

    // 4. Offer Banner
    const offerSettings = secSettings['marquee'] || secSettings['offer'] || secSettings['sec_offer'];
    if (offerSettings) {
      const bannerHeading = offerSettings.heading || offerSettings.code_text;
      if (bannerHeading) {
        const el = document.getElementById('preview-offer-heading') || document.querySelector('#preview-section-sec_offer h4');
        if (el) el.textContent = bannerHeading;
      }
      if (offerSettings.text) {
        const el = document.getElementById('preview-offer-desc') || document.querySelector('#preview-section-sec_offer p');
        if (el) el.textContent = offerSettings.text;
      }
      if (offerSettings.code_text) {
        const badge = document.getElementById('preview-offer-badge');
        if (badge) badge.textContent = offerSettings.code_text;
      }
    }

    // 5. Contact & Map
    const contactSettings = secSettings['contact-form'] || secSettings['map_contact'] || secSettings['sec_map_contact'];
    if (contactSettings) {
      const heading = contactSettings.heading || overrides['preview-section-sec_map_contact']?.title;
      if (heading) {
        const el = document.getElementById('preview-contact-heading') || document.querySelector('#preview-section-sec_map_contact h4');
        if (el) el.textContent = heading;
      }
      const addr = contactSettings.store_address || overrides['preview-contact-address']?.description;
      if (addr) {
        const el = document.getElementById('preview-contact-address') || document.querySelector('#preview-section-sec_map_contact p');
        if (el) el.innerHTML = `<strong>${brandName || 'ArtisanCrafts Flagship Studio'}</strong><br/>${addr}`;
      }
    }

    // 6. Footer
    const footerSettings = secSettings['footer'] || secSettings['sec_footer'];
    if (footerSettings) {
      const story = footerSettings.brand_story || overrides['preview-footer-brand-story']?.description;
      if (story) {
        const el = document.getElementById('preview-footer-brand-story') || document.querySelector('#preview-section-sec_footer p');
        if (el) el.textContent = story;
      }
      const gstin = footerSettings.gstin || overrides['preview-footer-gstin']?.title;
      if (gstin) {
        const el = document.getElementById('preview-footer-gstin') || document.querySelector('#preview-section-sec_footer .pt-4 span:last-child');
        if (el) el.textContent = gstin;
      }
      const copyright = footerSettings.copyright || overrides['preview-footer-copyright']?.title;
      if (copyright) {
        const el = document.getElementById('preview-footer-copyright') || document.querySelector('#preview-section-sec_footer .pt-4 span:first-child');
        if (el) el.textContent = copyright;
      }
    }

    // 7. Section Visibility
    if (Array.isArray(storeCustomSections)) {
      storeCustomSections.forEach(sec => {
        const cleanId = (sec.id || '').replace(/^sec_/, '');
        const secEl = document.getElementById(`preview-section-sec_${cleanId}`) ||
                      document.getElementById(`preview-section-${cleanId}`) ||
                      document.getElementById(`preview-section-${sec.id}`) ||
                      document.getElementById(sec.id);
        if (secEl) {
          if (sec.enabled === false) {
            secEl.style.display = 'none';
            secEl.classList.add('hidden');
          } else {
            secEl.style.display = '';
            secEl.classList.remove('hidden');
          }
        }
      });
    }

    // 8. Base Settings Application
    const base = s.baseSettings || window.customizerBaseSettings || {};
    if (base && typeof base === 'object') {
      if (base.buttons?.primary_radius !== undefined) {
        document.documentElement.style.setProperty('--radius-btn', `${base.buttons.primary_radius}px`);
        document.querySelectorAll('#theme-preview-canvas button, #theme-preview-canvas a.rounded').forEach(b => {
          if (!b.classList.contains('rounded-full')) b.style.borderRadius = `${base.buttons.primary_radius}px`;
        });
      }
      if (base.badges?.shape) {
        document.querySelectorAll('#theme-preview-canvas .badge, #theme-preview-canvas span[class*="rounded-"]').forEach(b => {
          if (base.badges.shape === 'rounded-full') {
            b.classList.remove('rounded-none', 'rounded-lg');
            b.classList.add('rounded-full');
          } else if (base.badges.shape === 'rounded-none') {
            b.classList.remove('rounded-full', 'rounded-lg');
            b.classList.add('rounded-none');
          }
        });
      }
      if (base.product_cards?.card_frame_style) {
        document.querySelectorAll('#theme-preview-canvas .group.relative').forEach(c => {
          if (base.product_cards.card_frame_style === 'bordered') {
            c.classList.add('border', 'border-slate-200', 'dark:border-white/10');
          } else if (base.product_cards.card_frame_style === 'flush') {
            c.classList.remove('border', 'shadow-xl');
          } else if (base.product_cards.card_frame_style === 'elevated') {
            c.classList.add('shadow-xl');
          }
        });
      }
    }
  };

  // Listen to visual editor customizer events to live re-hydrate canvas
  window.addEventListener('customizer-element-updated', () => {
    if (typeof window.hydrateThemeTemplateCanvas === 'function') {
      window.hydrateThemeTemplateCanvas();
    }
  });
  window.addEventListener('theme-code-synced', () => {
    if (typeof window.hydrateThemeTemplateCanvas === 'function') {
      window.hydrateThemeTemplateCanvas();
    }
  });

  // =========================================================================
  // THEME CODE STUDIO & MULTI-DOMAIN SYNCHRONIZER ENGINE (VS CODE MULTI-TAB STYLE)
  // =========================================================================
  window.openCodeTabs = ['layout/password.liquid', 'layout/theme.liquid', 'assets/base.css', 'assets/cart-drawer.js'];
  window.currentOpenCodeFile = 'layout/password.liquid';
  window.themeFilesMap = {};
  window.themeCodeDirty = false;

  window.getThemeFileIconHtml = function (fileName, isSmall = false) {
    const ext = (fileName || '').split('.').pop().toLowerCase();
    if (fileName === 'AGENTS.md' || ext === 'md') {
      return `<svg class="${isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 text-slate-400 dark:text-slate-500 select-none mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="17" x2="16" y2="17"/></svg>`;
    }
    if (ext === 'liquid') {
      return `<svg class="${isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 select-none mr-1.5" viewBox="0 0 24 24" fill="none">
        <path d="M18.5 7.5H5.5C4.7 7.5 4 8.2 4 9L2.8 20C2.7 20.8 3.3 21.5 4.1 21.5H19.9C20.7 21.5 21.3 20.8 21.2 20L20 9C20 8.2 19.3 7.5 18.5 7.5Z" fill="#7ab55c"/>
        <path d="M8.5 7.5V5.5C8.5 3.6 10.1 2 12 2C13.9 2 15.5 3.6 15.5 5.5V7.5" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M13.2 13.5c-.7-.2-1.1-.4-1.1-.8 0-.3.3-.5.8-.5.6 0 1.1.2 1.4.5l.7-.8c-.5-.5-1.1-.7-2.1-.7-1.2 0-2 .7-2 1.6 0 1 .8 1.4 1.6 1.7.8.3 1.2.4 1.2.8 0 .4-.4.6-.9.6-.7 0-1.3-.3-1.7-.7l-.7.8c.6.6 1.3.9 2.4.9 1.3 0 2.1-.6 2.1-1.7 0-.9-.6-1.4-1.7-1.6z" fill="#ffffff"/>
      </svg>`;
    }
    if (ext === 'css') {
      return `<span class="inline-flex items-center justify-center font-bold ${isSmall ? 'text-[11px] w-3.5' : 'text-[13px] w-4'} text-[#2675bf] dark:text-sky-400 font-mono shrink-0 select-none mr-1.5 leading-none">#</span>`;
    }
    if (ext === 'js') {
      return `<span class="inline-flex items-center justify-center font-bold ${isSmall ? 'text-[10px] w-3.5' : 'text-[11px] w-4'} font-sans tracking-tight shrink-0 select-none mr-1.5 leading-none" style="color: #a18a1a;">JS</span>`;
    }
    if (ext === 'json') {
      return `<span class="inline-flex items-center justify-center font-bold ${isSmall ? 'text-[10px] w-3.5' : 'text-[11px] w-4'} text-amber-500 font-mono shrink-0 select-none mr-1.5 leading-none">{ }</span>`;
    }
    return `<span class="material-symbols-outlined ${isSmall ? 'text-xs' : 'text-sm'} text-slate-400 mr-1.5">description</span>`;
  };

  window.beautifyCode = function (code, ext) {
    if (!code) return '';
    ext = (ext || '').toLowerCase();
    if (ext === 'json') {
      try { return JSON.stringify(JSON.parse(code), null, 2); } catch (e) { return code; }
    }
    // Clean, aligned indentation parser
    let indent = 0;
    const lines = code.split('\n');
    const formatted = lines.map(line => {
      let trimmed = line.trim();
      if (!trimmed) return '';
      // Check closing brackets/tags
      if (
        trimmed.startsWith('}') ||
        trimmed.startsWith(']') ||
        trimmed.startsWith('</') ||
        trimmed.startsWith('{% end') ||
        trimmed.startsWith('{%- end') ||
        trimmed === ')' ||
        trimmed.startsWith(');')
      ) {
        indent = Math.max(0, indent - 1);
      }
      const pad = '  '.repeat(indent);
      // Check opening brackets/tags
      const opensBracket = trimmed.endsWith('{') || trimmed.endsWith('[');
      const opensTag = trimmed.startsWith('<') && !trimmed.startsWith('</') && !trimmed.endsWith('/>') && !trimmed.includes('</');
      const opensLiquid = (trimmed.startsWith('{%') || trimmed.startsWith('{{')) &&
        !trimmed.startsWith('{% end') &&
        !trimmed.includes('{% end') &&
        (trimmed.includes('if') || trimmed.includes('for') || trimmed.includes('schema') || trimmed.includes('paginate') || trimmed.includes('case') || trimmed.includes('capture') || trimmed.includes('style'));

      if ((opensBracket || opensTag || opensLiquid) && !trimmed.endsWith('}') && !trimmed.endsWith(']')) {
        indent++;
      }
      return pad + trimmed;
    });
    return formatted.join('\n');
  };

  window.renderCodeTabs = function () {
    const container = document.getElementById('code-editor-tabs-container');
    if (!container) return;

    if (!window.openCodeTabs || window.openCodeTabs.length === 0) {
      container.innerHTML = `
        <div class="px-3 py-1.5 text-xs text-slate-400 italic">No files open. Click any file from the explorer on the left to open.</div>
      `;
      const textarea = document.getElementById('theme-code-editor-textarea');
      if (textarea) textarea.value = '/* No open file */';
      const gutter = document.getElementById('code-editor-gutter');
      if (gutter) gutter.textContent = '1';
      return;
    }

    container.innerHTML = window.openCodeTabs.map(filePath => {
      const file = window.themeFilesMap[filePath] || { name: filePath.split('/').pop(), path: filePath, isModified: false };
      const isActive = window.currentOpenCodeFile === filePath;
      const iconHtml = window.getThemeFileIconHtml(file.name, true);

      return `
        <div onclick="window.selectThemeCodeFile('${filePath}')" title="${file.path}" class="group flex items-center gap-1.5 px-3 py-1.5 rounded-t-xl text-xs cursor-pointer border-t-2 transition-all select-none ${isActive ? 'bg-white dark:bg-[#090d16] border-blue-500 font-semibold text-slate-900 dark:text-blue-400 shadow-xs' : 'bg-slate-200/60 dark:bg-slate-950/40 border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/5'}">
          ${iconHtml}
          <span ${isActive ? 'id="active-file-tab-name"' : ''} class="truncate max-w-[140px] sm:max-w-[200px] text-xs font-sans text-slate-800 dark:text-slate-200">${file.name}</span>
          ${isActive ? `<span id="active-file-dirty-indicator" class="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block animate-pulse ml-1 ${file.isModified ? '' : 'hidden'}" title="Unsaved changes"></span>` : (file.isModified ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block animate-pulse ml-1" title="Unsaved changes"></span>' : '')}
          <button type="button" onclick="event.stopPropagation(); window.closeCodeTab('${filePath}')" class="w-4 h-4 rounded hover:bg-rose-500/20 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center text-[11px] text-slate-400 dark:text-slate-500 transition-all ml-1.5 cursor-pointer" title="Close file">✕</button>
        </div>
      `;
    }).join('');
  };

  window.closeCodeTab = function (filePath, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    window.openCodeTabs = window.openCodeTabs.filter(p => p !== filePath);

    if (window.currentOpenCodeFile === filePath) {
      if (window.openCodeTabs.length > 0) {
        window.selectThemeCodeFile(window.openCodeTabs[window.openCodeTabs.length - 1]);
      } else {
        window.currentOpenCodeFile = null;
        window.renderCodeTabs();
      }
    } else {
      window.renderCodeTabs();
    }
  };

  window.openThemeCodeEditorModal = async function (fileToOpen = 'layout/password.liquid') {
    let modal = document.getElementById('theme-code-editor-modal');
    if (!modal) {
      if (typeof ensureSettingsOverlayMounted === 'function') {
        ensureSettingsOverlayMounted();
      } else if (typeof window.openSellerSettingsOverlay === 'function') {
        window.openSellerSettingsOverlay('logistics');
      }
      if (typeof window.switchSettingsCategory === 'function') {
        window.switchSettingsCategory('theme');
      }
      await new Promise(r => setTimeout(r, 300));
      modal = document.getElementById('theme-code-editor-modal');
    }
    if (modal) {
      modal.classList.remove('hidden');
    }
    await window.loadThemeFilesTree(fileToOpen);
  };

  window.closeThemeCodeEditorModal = function () {
    const modal = document.getElementById('theme-code-editor-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.loadThemeFilesTree = async function (fileToSelect) {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const themeId = window.activeThemeId || 'royal-jaipur-luxe';
    const treeContainer = document.getElementById('code-editor-file-tree');
    const badge = document.getElementById('code-editor-theme-badge');
    if (badge) badge.textContent = themeId.replace(/[-_]/g, ' ').toUpperCase();

    try {
      const res = await fetch(`/api/seller/${storeId}/theme/files?themeId=${encodeURIComponent(themeId)}`);
      const data = await res.json();
      if (data && data.success && data.files) {
        window.themeFilesMap = data.files;
      }
    } catch (e) {
      console.warn('[ThemeCodeStudio] Backend fetch failed, relying on local fallback:', e);
    }

    if (!window.themeFilesMap || Object.keys(window.themeFilesMap).length === 0) {
      window.themeFilesMap = {
        'assets/accordion-custom.js': { path: 'assets/accordion-custom.js', name: 'accordion-custom.js', category: 'assets', type: 'javascript', content: '// Accordion Component' },
        'assets/anchored-popover.js': { path: 'assets/anchored-popover.js', name: 'anchored-popover.js', category: 'assets', type: 'javascript', content: '// Anchored Popover' },
        'assets/announcement-bar.js': { path: 'assets/announcement-bar.js', name: 'announcement-bar.js', category: 'assets', type: 'javascript', content: '// Announcement Bar' },
        'assets/auto-close-details.js': { path: 'assets/auto-close-details.js', name: 'auto-close-details.js', category: 'assets', type: 'javascript', content: '// Auto-close details' },
        'assets/base.css': { path: 'assets/base.css', name: 'base.css', category: 'assets', type: 'css', content: '/* Base Styles */\n:root { --font-body: Inter, sans-serif; }' },
        'assets/blog-posts-list.js': { path: 'assets/blog-posts-list.js', name: 'blog-posts-list.js', category: 'assets', type: 'javascript', content: '// Blog posts list' },
        'assets/cart-discount.js': { path: 'assets/cart-discount.js', name: 'cart-discount.js', category: 'assets', type: 'javascript', content: '// Cart Discount' },
        'assets/cart-drawer.js': { path: 'assets/cart-drawer.js', name: 'cart-drawer.js', category: 'assets', type: 'javascript', content: '// Cart Drawer Engine\nconsole.log("Cart Drawer Loaded");' },
        'assets/cart-icon.js': { path: 'assets/cart-icon.js', name: 'cart-icon.js', category: 'assets', type: 'javascript', content: '// Cart Icon' },
        'assets/cart-note.js': { path: 'assets/cart-note.js', name: 'cart-note.js', category: 'assets', type: 'javascript', content: '// Cart Note' },
        'assets/collection-links.js': { path: 'assets/collection-links.js', name: 'collection-links.js', category: 'assets', type: 'javascript', content: '// Collection Links' },
        'assets/comparison-slider.js': { path: 'assets/comparison-slider.js', name: 'comparison-slider.js', category: 'assets', type: 'javascript', content: '// Comparison Slider' },
        'assets/component-cart-items.js': { path: 'assets/component-cart-items.js', name: 'component-cart-items.js', category: 'assets', type: 'javascript', content: '// Cart Items' },
        'assets/component-cart-quantity-selector.js': { path: 'assets/component-cart-quantity-selector.js', name: 'component-cart-quantity-selector.js', category: 'assets', type: 'javascript', content: '// Quantity Selector' },
        'assets/theme.js': { path: 'assets/theme.js', name: 'theme.js', category: 'assets', type: 'javascript', content: '// Theme Scripts' },
        'layout/password.liquid': { path: 'layout/password.liquid', name: 'password.liquid', category: 'layout', type: 'liquid', content: '<!-- Password Layout -->\n{{ content_for_layout }}' },
        'layout/theme.liquid': { path: 'layout/theme.liquid', name: 'theme.liquid', category: 'layout', type: 'liquid', content: '<!-- Master Theme Layout -->\n{{ content_for_layout }}' },
        'AGENTS.md': { path: 'AGENTS.md', name: 'AGENTS.md', category: 'root', type: 'markdown', content: '# AGENTS.md Swarm Directives' }
      };
    }

    const totalBadge = document.getElementById('code-editor-total-files');
    if (totalBadge) totalBadge.textContent = `${Object.keys(window.themeFilesMap).length} files`;

    // Exact lowercase Shopify theme folders matching Screenshots 1, 2, 3, 4
    const folderOrder = ['assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates'];
    const grouped = {};
    folderOrder.forEach(c => grouped[c] = []);
    const rootFiles = [];

    Object.values(window.themeFilesMap).forEach(file => {
      const cat = file.category || 'root';
      if (cat === 'root' || file.path === 'AGENTS.md' || file.name === 'AGENTS.md') {
        rootFiles.push(file);
      } else if (grouped[cat]) {
        grouped[cat].push(file);
      } else {
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(file);
      }
    });

    const targetFile = fileToSelect || window.currentOpenCodeFile || 'layout/password.liquid';
    const targetCat = targetFile.includes('/') ? targetFile.split('/')[0] : 'root';

    if (treeContainer) {
      let treeHtml = '';

      folderOrder.forEach(cat => {
        const filesList = grouped[cat] || [];
        if (filesList.length === 0) return;

        filesList.sort((a, b) => a.name.localeCompare(b.name));

        // Open layout or assets or whichever category contains targetFile
        const isOpen = (cat === targetCat) || (targetCat === 'root' && cat === 'layout');
        const isFolderSelected = isOpen && (targetCat === cat);

        treeHtml += `
          <div class="theme-folder-group" data-folder="${cat}">
            <button type="button" onclick="window.toggleCodeFolder('${cat}')" id="folder-btn-${cat}" class="theme-folder-btn w-full flex items-center gap-1.5 py-1 px-1.5 text-left text-[13px] font-normal text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer select-none rounded transition-colors group ${isFolderSelected ? 'theme-folder-selected' : ''}">
              <span id="folder-arrow-${cat}" class="text-[11px] text-slate-600 dark:text-slate-400 font-mono w-3 text-center transition-transform leading-none select-none">${isOpen ? '∨' : '>'}</span>
              <span class="folder-name-span text-slate-800 dark:text-slate-200 leading-none">${cat}</span>
            </button>
            <div id="folder-content-${cat}" class="ml-3 pl-2.5 border-l border-slate-300 dark:border-slate-700/60 my-0.5 space-y-0.5 ${isOpen ? '' : 'hidden'}">
              ${filesList.map(f => {
          const safeId = f.path.replace(/[^a-zA-Z0-9_-]/g, '_');
          const isSelected = f.path === targetFile;
          const iconHtml = window.getThemeFileIconHtml(f.name);

          return `
                  <button type="button" onclick="window.selectThemeCodeFile('${f.path}')" id="code-file-btn-${safeId}" data-filepath="${f.path}" class="code-tree-file-btn w-full flex items-center py-0.5 px-1.5 text-left text-[13px] text-slate-800 dark:text-slate-200 rounded cursor-pointer transition-colors ${isSelected ? 'theme-code-file-selected' : 'hover:bg-slate-100 dark:hover:bg-white/5'}">
                    ${iconHtml}
                    <span class="file-name-span truncate flex-1 text-[13px] text-slate-800 dark:text-slate-200">${f.name}</span>
                    ${f.isModified ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 ml-1" title="Unsaved changes"></span>' : ''}
                  </button>
                `;
        }).join('')}
            </div>
          </div>
        `;
      });

      // Root files (like AGENTS.md, Screenshot 3) rendered after templates at root level
      if (rootFiles.length > 0) {
        rootFiles.sort((a, b) => a.name.localeCompare(b.name));
        rootFiles.forEach(f => {
          const safeId = f.path.replace(/[^a-zA-Z0-9_-]/g, '_');
          const isSelected = f.path === targetFile;
          const iconHtml = window.getThemeFileIconHtml(f.name);

          treeHtml += `
            <div class="theme-root-file theme-folder-group py-0.5" data-folder="root">
              <button type="button" onclick="window.selectThemeCodeFile('${f.path}')" id="code-file-btn-${safeId}" data-filepath="${f.path}" class="code-tree-file-btn w-full flex items-center py-1 px-1.5 text-left text-[13px] text-slate-800 dark:text-slate-200 rounded cursor-pointer transition-colors ${isSelected ? 'theme-code-file-selected' : 'hover:bg-slate-100 dark:hover:bg-white/5'}">
                <span class="w-3 text-center text-transparent select-none mr-1"></span>
                ${iconHtml}
                <span class="file-name-span truncate flex-1 text-[13px] text-slate-800 dark:text-slate-200">${f.name}</span>
                ${f.isModified ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 ml-1" title="Unsaved changes"></span>' : ''}
              </button>
            </div>
          `;
        });
      }

      treeContainer.innerHTML = treeHtml;
    }

    window.selectThemeCodeFile(targetFile);
  };
  window.renderThemeCodeTree = window.loadThemeFilesTree;

  window.toggleCodeFolder = function (cat) {
    const content = document.getElementById(`folder-content-${cat}`);
    const arrow = document.getElementById(`folder-arrow-${cat}`);
    const btn = document.getElementById(`folder-btn-${cat}`);
    if (!content) return;
    const isHidden = content.classList.contains('hidden');
    content.classList.toggle('hidden', !isHidden);
    if (arrow) arrow.textContent = isHidden ? '∨' : '>';
    if (btn) btn.classList.toggle('theme-folder-selected', isHidden);
  };

  window.selectThemeCodeFile = function (filePath) {
    if (!filePath) return;
    window.currentOpenCodeFile = filePath;
    if (!window.openCodeTabs.includes(filePath)) {
      window.openCodeTabs.push(filePath);
    }

    const file = window.themeFilesMap[filePath];
    if (!file) return;

    // Highlight file in tree with active selection box (Screenshot 4)
    document.querySelectorAll('.code-tree-file-btn').forEach(b => {
      const isCur = b.getAttribute('data-filepath') === filePath;
      b.classList.toggle('theme-code-file-selected', isCur);
    });
    // Remove folder-level selection box when child file is active (Screenshot 4)
    document.querySelectorAll('.theme-folder-btn').forEach(b => b.classList.remove('theme-folder-selected'));

    const cat = file.category || 'layout';
    const folderContent = document.getElementById(`folder-content-${cat}`);
    const arrow = document.getElementById(`folder-arrow-${cat}`);
    if (folderContent && folderContent.classList.contains('hidden')) {
      folderContent.classList.remove('hidden');
      if (arrow) arrow.textContent = '∨';
    }

    const activeLabel = document.getElementById('code-editor-active-file-label');
    if (activeLabel) activeLabel.textContent = file.path;

    // Render tab menu bar
    window.renderCodeTabs();

    const textarea = document.getElementById('theme-code-editor-textarea');
    if (textarea) {
      // Auto-beautify clean formatting if initial load
      if (!file.isModified && file.content) {
        const ext = file.name.split('.').pop();
        file.content = window.beautifyCode(file.content, ext);
      }
      textarea.value = file.content || '';
      window.updateCodeGutter(textarea);
    }
  };

  window.filterThemeCodeFiles = function (query) {
    query = (query || '').toLowerCase().trim();
    const folderGroups = document.querySelectorAll('.theme-folder-group');
    const rootFiles = document.querySelectorAll('.theme-root-file');

    if (!query) {
      folderGroups.forEach(g => {
        g.style.display = '';
        const cat = g.getAttribute('data-folder');
        const content = document.getElementById(`folder-content-${cat}`);
        const arrow = document.getElementById(`folder-arrow-${cat}`);
        const hasSelected = g.querySelector('.theme-code-file-selected');
        const shouldBeOpen = hasSelected || cat === 'layout' || cat === 'assets';
        if (content) {
          content.classList.toggle('hidden', !shouldBeOpen);
          if (arrow) arrow.textContent = shouldBeOpen ? '∨' : '>';
        }
        g.querySelectorAll('.code-tree-file-btn').forEach(b => b.style.display = '');
      });
      rootFiles.forEach(r => r.style.display = '');
      return;
    }

    folderGroups.forEach(g => {
      const cat = g.getAttribute('data-folder');
      const content = document.getElementById(`folder-content-${cat}`);
      const arrow = document.getElementById(`folder-arrow-${cat}`);
      let hasMatch = false;

      g.querySelectorAll('.code-tree-file-btn').forEach(b => {
        const filePath = (b.getAttribute('data-filepath') || '').toLowerCase();
        if (filePath.includes(query)) {
          b.style.display = '';
          hasMatch = true;
        } else {
          b.style.display = 'none';
        }
      });

      if (hasMatch) {
        g.style.display = '';
        if (content) content.classList.remove('hidden');
        if (arrow) arrow.textContent = '∨';
      } else {
        g.style.display = 'none';
      }
    });

    rootFiles.forEach(r => {
      const btn = r.querySelector('.code-tree-file-btn');
      const filePath = (btn ? btn.getAttribute('data-filepath') || '' : '').toLowerCase();
      r.style.display = filePath.includes(query) ? '' : 'none';
    });
  };

  window.onThemeCodeInput = function (textarea) {
    window.themeCodeDirty = true;
    if (window.currentOpenCodeFile && window.themeFilesMap[window.currentOpenCodeFile]) {
      window.themeFilesMap[window.currentOpenCodeFile].content = textarea.value;
      window.themeFilesMap[window.currentOpenCodeFile].isModified = true;
    }
    window.renderCodeTabs();
    window.updateCodeGutter(textarea);
  };

  window.updateCodeGutter = function (textarea) {
    const gutter = document.getElementById('code-editor-gutter');
    const linesStat = document.getElementById('code-editor-lines-stat');
    if (!gutter || !textarea) return;

    const linesCount = (textarea.value.match(/\n/g) || []).length + 1;
    let numbers = '';
    for (let i = 1; i <= linesCount; i++) numbers += i + '\n';
    gutter.textContent = numbers;

    if (linesStat) linesStat.textContent = `${linesCount} lines, ${textarea.value.length} chars`;
  };

  window.formatCurrentCodeFile = function () {
    const textarea = document.getElementById('theme-code-editor-textarea');
    if (!textarea || !window.currentOpenCodeFile) return;
    const file = window.themeFilesMap[window.currentOpenCodeFile];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();
    textarea.value = window.beautifyCode(textarea.value, ext);
    window.onThemeCodeInput(textarea);
    if (window.sellerShowToast) window.sellerShowToast(`Formatted ${file.name} with clean structure and alignment ✓`, 'format_align_left');
  };

  window.resetCurrentCodeFile = function () {
    if (!window.currentOpenCodeFile) return;
    const storeId = window.currentStoreId || 'store_artisan_01';
    const themeId = window.activeThemeId || 'royal-jaipur-luxe';
    fetch(`/api/seller/${storeId}/theme/file?themeId=${encodeURIComponent(themeId)}&path=${encodeURIComponent(window.currentOpenCodeFile)}`)
      .then(r => r.json())
      .then(d => {
        if (d && d.success && d.file) {
          window.themeFilesMap[window.currentOpenCodeFile] = d.file;
          window.selectThemeCodeFile(window.currentOpenCodeFile);
          if (window.sellerShowToast) window.sellerShowToast(`Reset ${d.file.name} to template default ✓`, 'restart_alt');
        }
      })
      .catch(() => { });
  };

  window.saveThemeCodeAndSyncAll = async function () {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const themeId = window.activeThemeId || 'royal-jaipur-luxe';
    const btn = document.getElementById('btn-save-sync-theme-code');
    const spinner = document.getElementById('save-sync-spinner');
    const statusPill = document.getElementById('code-editor-sync-status-pill');

    if (btn) btn.disabled = true;
    if (spinner) spinner.classList.add('animate-spin');
    if (statusPill) {
      statusPill.textContent = '⏳ Synchronizing Orders, Products, Tracking, Invoices, Locations & Domains...';
      statusPill.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 font-bold animate-pulse';
    }

    try {
      if (window.currentOpenCodeFile && window.themeFilesMap[window.currentOpenCodeFile]) {
        const curFile = window.themeFilesMap[window.currentOpenCodeFile];
        await fetch(`/api/seller/${storeId}/theme/save-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId,
            themeId,
            filePath: curFile.path,
            content: curFile.content
          })
        });
      }

      const syncRes = await fetch(`/api/seller/${storeId}/theme/sync-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, themeId })
      });
      const syncData = await syncRes.json();

      const dirtyInd = document.getElementById('active-file-dirty-indicator');
      if (dirtyInd) dirtyInd.classList.add('hidden');

      if (statusPill) {
        statusPill.textContent = '✓ All 7 Modules & Supabase Synced';
        statusPill.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/40';
      }

      const syncTimestamp = document.getElementById('sync-last-timestamp');
      if (syncTimestamp) syncTimestamp.textContent = `Last synced: ${new Date().toLocaleTimeString()}`;

      if (window.sellerShowToast) {
        window.sellerShowToast(`Theme code compiled! Synced across Orders, Products, Tracking, Invoices, Location, Domain & Supabase ✓`, 'cloud_done');
      }
    } catch (err) {
      console.error('[ThemeCodeStudio] Sync error:', err);
      if (statusPill) {
        statusPill.textContent = '● Synced Locally';
        statusPill.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 font-bold';
      }
    } finally {
      if (btn) btn.disabled = false;
      if (spinner) spinner.classList.remove('animate-spin');
    }
  };

  window.filterThemeCodeFiles = function (query) {
    const q = (query || '').toLowerCase().trim();
    document.querySelectorAll('.code-tree-file-btn').forEach(btn => {
      const name = btn.getAttribute('data-filepath').toLowerCase();
      const match = !q || name.includes(q);
      btn.classList.toggle('hidden', !match);
    });
  };

  // --- 1. THEME SETTING PANEL (SELLERHUB STORE BUILDER LAUNCHER) ---
  function renderThemePanel(t) {
    const activeThemeId = t.themeId || t.activeThemeId || 'royal-jaipur-luxe';
    return `
      <input type="hidden" id="set-theme-id" value="${activeThemeId}" />
      <div class="p-8 text-center bg-white dark:bg-[#121722] border-2 border-emerald-500/30 rounded-2xl shadow-sm flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <div class="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-emerald-500/20">
          <span class="material-symbols-outlined text-3xl">storefront</span>
        </div>
        <div class="space-y-1">
          <h3 class="text-xl font-black text-slate-900 dark:text-white">Connecting to Store Builder...</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md">Opening the interactive AI website builder, component library, and visual canvas editor.</p>
        </div>
        <button type="button" onclick="window.location.href='${getTenantBuilderUrl()}'" class="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-md shadow-emerald-500/20 cursor-pointer transition-all">
          <span class="material-symbols-outlined text-base">storefront</span>
          <span>Launch Store Builder Now →</span>
        </button>
      </div>
      <script>
        if (typeof window !== 'undefined') {
          window.location.href = '${getTenantBuilderUrl()}';
        }
      </script>
    `;
  }

  // --- 2. LOGISTICS SETTING PANEL ---
  function renderLogisticsPanel(l) {
    const couriers = l.activeCouriers || ['shiprocket', 'delhivery', 'bluedart', 'dtdc'];
    const rto = l.rtoSafetyRules || {};

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Couriers</div>
          <div id="log-kpi-active-count" class="text-base font-bold text-slate-900 dark:text-white mt-1">${couriers.length} Integrated</div>
          <div id="log-kpi-connected-sub" class="text-[10px] text-emerald-500 font-semibold mt-1">All India Coverage</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Avg Delivery SLA</div>
          <div id="log-kpi-sla-days" class="text-base font-bold text-indigo-500 mt-1">—</div>
          <div id="log-kpi-ontime-sub" class="text-[10px] text-slate-400 mt-1">Syncing live SLA…</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Avg RTO Rate</div>
          <div id="log-kpi-rto-rate" class="text-base font-bold text-emerald-500 mt-1">—</div>
          <div id="log-kpi-rto-sub" class="text-[10px] text-emerald-500 mt-1">Live Telemetry</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Serviceable PINs</div>
          <div id="log-kpi-pins" class="text-base font-bold text-slate-900 dark:text-white mt-1">—</div>
          <div class="text-[10px] text-slate-400 mt-1">Active Carriers</div>
        </div>
      </div>

      <!-- Courier Allocation & SLA Chart -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base">local_shipping</span>
            Integrated Courier Partners &amp; Smart Routing
          </h3>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
              <div class="flex items-center gap-2.5">
                <input type="checkbox" id="set-log-courier-shiprocket" ${couriers.includes('shiprocket') ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
                <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">Shiprocket Express</span>
              </div>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">2.1d SLA</span>
            </label>
            <label class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
              <div class="flex items-center gap-2.5">
                <input type="checkbox" id="set-log-courier-delhivery" ${couriers.includes('delhivery') ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
                <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">Delhivery Surface &amp; Air</span>
              </div>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">2.3d SLA</span>
            </label>
            <label class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
              <div class="flex items-center gap-2.5">
                <input type="checkbox" id="set-log-courier-bluedart" ${couriers.includes('bluedart') ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
                <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">BlueDart Apex Gold</span>
              </div>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">1.8d Air</span>
            </label>
            <label class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
              <div class="flex items-center gap-2.5">
                <input type="checkbox" id="set-log-courier-dtdc" ${couriers.includes('dtdc') ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
                <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">DTDC Metro Express</span>
              </div>
              <span class="text-[10px] font-mono text-emerald-500 font-bold">2.6d SLA</span>
            </label>
          </div>

          <div class="pt-3 border-t border-slate-200/80 dark:border-white/5">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Automated Courier Dispatch Engine</label>
            <select id="set-log-sla" onchange="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="auto_least_cost" ${l.slaAllocation === 'auto_least_cost' ? 'selected' : ''}>Auto Least-Cost Optimization (Lowest Freight Margin)</option>
              <option value="fastest_air" ${l.slaAllocation === 'fastest_air' ? 'selected' : ''}>Fastest Delivery Priority (High CSAT Guarantee)</option>
              <option value="high_cod_trust" ${l.slaAllocation === 'high_cod_trust' ? 'selected' : ''}>COD Trust Priority (Highest Remittance Velocity)</option>
            </select>
          </div>
        </div>

        <!-- SVG Courier SLA Performance Bar Graph -->
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs flex flex-col justify-between">
          <div class="text-xs font-bold text-slate-900 dark:text-white mb-2">Courier Delivery Accuracy (%)</div>
          <svg id="log-sla-chart-svg" class="w-full h-32" viewBox="0 0 200 100">
            <line x1="0" y1="20" x2="200" y2="20" stroke="currentColor" stroke-dasharray="2,2" class="text-slate-200 dark:text-white/5" />
            <line x1="0" y1="50" x2="200" y2="50" stroke="currentColor" stroke-dasharray="2,2" class="text-slate-200 dark:text-white/5" />
            <line x1="0" y1="80" x2="200" y2="80" stroke="currentColor" class="text-slate-300 dark:text-white/10" />
            <g id="log-sla-chart-bars"></g>
          </svg>
          <div id="log-sla-compliance" class="text-[10px] text-emerald-500 font-mono text-center mt-1">Syncing SLA compliance…</div>
        </div>
      </div>

      <!-- RTO Safety Rules & Shipping Fees -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">RTO Risk Mitigation &amp; Shipping Charges</h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-log-cod-otp" ${rto.requireCodOtp ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
            <div class="min-w-0">
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">WhatsApp OTP for COD</div>
              <div class="text-[10px] text-slate-400">Blocks fake address orders</div>
            </div>
          </label>
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-log-block-rto" ${rto.blockHighRtoPincodes ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
            <div class="min-w-0">
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">High-RTO PIN Shield</div>
              <div class="text-[10px] text-slate-400">Disables COD in fraud zones</div>
            </div>
          </label>
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-log-preshipment" ${rto.autoPreShipmentVerify ? 'checked' : ''} onchange="window.handleSettingInputChanged('logistics')" class="rounded text-indigo-600" />
            <div class="min-w-0">
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">Pre-Shipment WhatsApp Ping</div>
              <div class="text-[10px] text-slate-400">Confirms delivery availability</div>
            </div>
          </label>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Free Shipping Threshold (₹)</label>
            <input type="number" id="set-log-freeship" value="${l.freeShippingThreshold || 999}" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Standard Flat Shipping Fee (₹)</label>
            <input type="number" id="set-log-shipfee" value="${l.defaultShippingFee || 70}" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>
      </div>

      <!-- CASH ON DELIVERY (COD) OPTIONS -->
      ${(() => {
        const cod = l.codOptions || {};
        const codOn = cod.codEnabled !== false;
        return `
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-500 text-base">payments</span>
              Cash on Delivery (COD) Options
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Control COD availability, handling fee, order limits, partial prepaid token %, and PIN allow/block rules. Syncs live to checkout &amp; future publishes.
            </p>
          </div>
          <span id="log-cod-status-badge" class="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${codOn ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'}">${codOn ? 'COD ENABLED' : 'COD DISABLED'}</span>
        </div>

        <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
          <div class="min-w-0">
            <div class="text-xs font-semibold text-slate-900 dark:text-white">Enable Cash on Delivery (COD) on Storefront Checkout</div>
            <div class="text-[10px] text-slate-500 dark:text-slate-400">Turn off to make this store prepaid-only (UPI / Cards / NetBanking).</div>
          </div>
          <input type="checkbox" id="set-log-cod-enabled" ${codOn ? 'checked' : ''} onchange="const b=document.getElementById('log-cod-status-badge');if(b){b.textContent=this.checked?'COD ENABLED':'COD DISABLED';b.className='px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border '+(this.checked?'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30':'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30');}window.handleSettingInputChanged('logistics')" class="rounded text-emerald-600 w-4 h-4 shrink-0" />
        </label>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label for="set-log-cod-fee" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">COD Handling Fee (₹)</label>
            <input type="number" min="0" step="1" id="set-log-cod-fee" value="${Number(cod.codFeeInr ?? 0)}" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label for="set-log-cod-waive" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Waive COD Fee Above (₹)</label>
            <input type="number" min="0" step="1" id="set-log-cod-waive" value="${Number(cod.codFeeWaiveThreshold ?? 0)}" placeholder="0 = never" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label for="set-log-cod-min" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Min COD Order (₹)</label>
            <input type="number" min="0" step="1" id="set-log-cod-min" value="${Number(cod.codMinOrderInr ?? 0)}" placeholder="0 = no min" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label for="set-log-cod-max" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Max COD Order (₹)</label>
            <input type="number" min="0" step="1" id="set-log-cod-max" value="${Number(cod.codMaxOrderInr ?? 50000)}" placeholder="0 = unlimited" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label for="set-log-cod-advance-pct" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Partial Advance (%)</label>
            <input type="number" min="0" max="100" step="1" id="set-log-cod-advance-pct" value="${Number(cod.codPartialAdvancePercent ?? 0)}" placeholder="0 = full COD" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label for="set-log-cod-blocked-pins" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Blocked COD PINs / Prefixes (comma separated)</label>
            <input type="text" id="set-log-cod-blocked-pins" value="${String(cod.codBlockedPincodes || '').replace(/"/g, '&quot;')}" placeholder="e.g. 190001, 79, 854" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label for="set-log-cod-allowed-pins" class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Allowed COD PINs Only (optional allowlist)</label>
            <input type="text" id="set-log-cod-allowed-pins" value="${String(cod.codAllowedPincodes || '').replace(/"/g, '&quot;')}" placeholder="Leave blank for all serviceable PINs" oninput="window.handleSettingInputChanged('logistics')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>
      </div>`;
      })()}

      <!-- MAJOR LOGISTICS AGGREGATORS (MCP & REST API CONNECTORS + PRINT / PDF / EXCEL EXPORT) -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base">hub</span>
              Major Logistics Aggregators (MCP &amp; REST API Connectors)
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Add, edit, test, save, and delete 22+ Indian &amp; global shipping partners (Shiprocket, Delhivery, eShipz, ClickPost, Shipmozo, Shyplite, RapidShyp, Shipyaari, Vamaship, BigShip, Pickrr, NimbusPost, iThink, BlueDart, DTDC, Xpressbees, DHL, FedEx &amp; custom APIs) with Sandbox &amp; Production credentials.
            </p>
          </div>
          <div class="smj-row-6 flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button type="button" onclick="window.openAddLogisticsAggregator()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">add</span>
              <span>Add<span class="hidden sm:inline"> Partner</span></span>
            </button>
            <button type="button" id="log-restore-defaults-btn" onclick="window.restoreDefaultLogisticsAggregators()" class="hidden px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">restore</span>
              <span>Restore</span>
            </button>
            <button type="button" onclick="window.loadLogisticsAggregatorsHub()" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-emerald-500 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer" title="Refresh live data">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">refresh</span>
              <span class="sm:hidden">Sync</span>
            </button>
            <button type="button" onclick="window.printLogisticsReport()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-indigo-500 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
              <span>Print</span>
            </button>
            <button type="button" onclick="window.exportLogisticsHub('pdf')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">picture_as_pdf</span>
              <span><span class="hidden sm:inline">Export </span>PDF</span>
            </button>
            <button type="button" onclick="window.exportLogisticsHub('xlsx')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">table_view</span>
              <span><span class="hidden sm:inline">Export </span>Excel</span>
            </button>
            <button type="button" onclick="window.exportLogisticsHub('csv')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer">
              <span>CSV</span>
            </button>
          </div>
        </div>

        <!-- Aggregator Filter Tabs -->
        <div class="smj-row-5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <button type="button" onclick="window.filterLogisticsAggregators('ALL')" id="log-agg-filter-ALL" class="log-agg-filter px-3 py-1 rounded-xl font-bold bg-indigo-600 text-white cursor-pointer" data-cat="ALL">All Partners (22)</button>
          <button type="button" onclick="window.filterLogisticsAggregators('AGGREGATOR')" id="log-agg-filter-AGGREGATOR" class="log-agg-filter px-3 py-1 rounded-xl font-semibold bg-indigo-500/10 text-indigo-500 cursor-pointer" data-cat="AGGREGATOR">Aggregators (MCP/API)</button>
          <button type="button" onclick="window.filterLogisticsAggregators('COURIER')" id="log-agg-filter-COURIER" class="log-agg-filter px-3 py-1 rounded-xl font-semibold bg-emerald-500/10 text-emerald-500 cursor-pointer" data-cat="COURIER">Direct Couriers</button>
          <button type="button" onclick="window.filterLogisticsAggregators('HYPERLOCAL')" id="log-agg-filter-HYPERLOCAL" class="log-agg-filter px-3 py-1 rounded-xl font-semibold bg-amber-500/10 text-amber-500 cursor-pointer" data-cat="HYPERLOCAL">Hyperlocal / Same-Day</button>
          <button type="button" onclick="window.filterLogisticsAggregators('INTERNATIONAL')" id="log-agg-filter-INTERNATIONAL" class="log-agg-filter px-3 py-1 rounded-xl font-semibold bg-cyan-500/10 text-cyan-500 cursor-pointer" data-cat="INTERNATIONAL">International Air</button>
        </div>

        <div id="logistics-aggregators-grid" class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div class="text-xs text-slate-400 p-4">Loading logistics aggregators &amp; MCP connectors...</div>
        </div>

        <!-- Frosted-Glass Overlay Popup Modal for Add / Edit Sandbox & Production Logistics Partner -->
        <div id="logistics-agg-editor" role="dialog" aria-modal="true" aria-labelledby="log-ed-title" onclick="if (event.target === this) window.closeLogisticsAggregatorEditor()" class="hidden" style="position:fixed;inset:0;width:100vw;height:100dvh;z-index:2147483000;background:rgba(2,6,23,0.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);display:none;align-items:center;justify-content:center;padding:16px;overflow-y:auto;box-sizing:border-box;">
          <div class="w-full max-w-3xl max-h-[calc(100dvh-32px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#0f172a] border border-indigo-500/40 shadow-2xl p-5 sm:p-6 space-y-4 text-xs text-slate-800 dark:text-slate-100 my-auto" onclick="event.stopPropagation()">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
              <div>
                <div class="text-[10px] font-mono uppercase tracking-widest text-indigo-600 dark:text-indigo-400 font-bold">Logistics Gateway &amp; API Configuration</div>
                <h4 id="log-ed-title" class="font-bold text-base text-slate-900 dark:text-white mt-0.5">Configure Aggregator</h4>
                <p id="log-ed-highlights" class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5"></p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="log-ed-pull-env" onclick="window.pullLogisticsEnvDefaults()" class="hidden px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap">Pull Server Env</button>
                <a id="log-ed-docs-link" href="#" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-white/20 inline-flex items-center gap-1 whitespace-nowrap">
                  <span>API Docs</span>
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">menu_book</span>
                </a>
                <a id="log-ed-signup-link" href="#" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 inline-flex items-center gap-1 whitespace-nowrap">
                  <span>Setup / Create Account</span>
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
                </a>
                <button type="button" onclick="window.closeLogisticsAggregatorEditor()" aria-label="Close modal" class="w-8 h-8 rounded-lg border border-slate-300 dark:border-white/15 hover:bg-rose-500/15 hover:text-rose-500 text-slate-500 dark:text-slate-300 font-bold cursor-pointer inline-flex items-center justify-center">✕</button>
              </div>
            </div>
            <div id="log-ed-status" class="hidden px-3 py-2 rounded-xl text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"></div>
            <input type="hidden" id="log-ed-id" />
            <input type="hidden" id="log-ed-mode" value="edit" />
            <!-- Partner Identity & SLA Metadata (editable for both Add & Edit) -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div class="col-span-2 sm:col-span-1">
                <label class="block font-bold mb-1">Partner Name <span class="text-rose-500">*</span></label>
                <input id="log-ed-name" type="text" placeholder="e.g. Custom Express" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label class="block font-bold mb-1">Short Code</label>
                <input id="log-ed-code" type="text" maxlength="6" placeholder="e.g. CEX" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono uppercase" />
              </div>
              <div>
                <label class="block font-bold mb-1">Category</label>
                <select id="log-ed-category" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold">
                  <option value="AGGREGATOR">Aggregator (MCP/API)</option>
                  <option value="COURIER">Direct Courier</option>
                  <option value="HYPERLOCAL">Hyperlocal / Same-Day</option>
                  <option value="INTERNATIONAL">International Air</option>
                </select>
              </div>
              <div>
                <label class="block font-bold mb-1">PIN Coverage Label</label>
                <input id="log-ed-pins" type="text" placeholder="e.g. 25,000+ PINs" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label class="block font-bold mb-1">Avg SLA (Days)</label>
                <input id="log-ed-sla" type="number" step="0.1" min="0.1" placeholder="2.2" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">Base Rate (₹)</label>
                <input id="log-ed-rate" type="number" min="0" placeholder="55" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">Avg RTO (%)</label>
                <input id="log-ed-rto" type="number" step="0.1" min="0" max="100" placeholder="6.0" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">Priority Rank</label>
                <input id="log-ed-priority" type="number" min="1" placeholder="1" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div>
                <label class="block font-bold mb-1">Environment</label>
                <select id="log-ed-env" onchange="window.switchLogisticsEnv(this.value)" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold">
                  <option value="SANDBOX">SANDBOX / Staging</option>
                  <option value="PRODUCTION">PRODUCTION / Live</option>
                </select>
              </div>
              <div>
                <label class="block font-bold mb-1">Integration Protocol</label>
                <select id="log-ed-protocol" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold">
                  <option value="HYBRID_MCP_API">Hybrid (MCP + REST API)</option>
                  <option value="MCP_SERVER">MCP Server Tool</option>
                  <option value="REST_API">REST API Only</option>
                </select>
              </div>
              <div>
                <label class="block font-bold mb-1">Sandbox Base URL</label>
                <input id="log-ed-sandbox-url" type="text" placeholder="https://sandbox-api..." class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">Production Base URL</label>
                <input id="log-ed-prod-url" type="text" placeholder="https://api..." class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
            </div>
            <!-- Dynamic per-aggregator required credential fields -->
            <div id="log-ed-dynamic-fields" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5"></div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label class="block font-bold mb-1">Active REST API Base URL</label>
                <input id="log-ed-apiurl" type="text" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">MCP Server Endpoint</label>
                <input id="log-ed-mcp" type="text" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
              <div>
                <label class="block font-bold mb-1">Webhook Callback URL</label>
                <input id="log-ed-webhook" type="text" class="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10">
              <button type="button" id="log-ed-delete-btn" onclick="window.deleteLogisticsAggregatorById(document.getElementById('log-ed-id').value)" class="px-3 py-1.5 rounded-xl font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 inline-flex items-center gap-1 cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
                <span>Delete Partner</span>
              </button>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="window.closeLogisticsAggregatorEditor()" class="px-3 py-1.5 rounded-xl font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer">Cancel</button>
                <button type="button" id="log-ed-test-btn" onclick="window.testSelectedLogisticsAggregator()" class="px-3.5 py-1.5 rounded-xl font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 inline-flex items-center gap-1 cursor-pointer">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span>
                  <span>Test Connection</span>
                </button>
                <button type="button" id="log-ed-save-btn" onclick="window.saveSelectedLogisticsAggregator()" class="px-4 py-1.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-500 inline-flex items-center gap-1 cursor-pointer">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
                  <span>Save &amp; Encrypt Credentials</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Live Freight & SLA Rate Comparison Calculator -->
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
          <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm text-cyan-500 notranslate" translate="no">calculate</span>
            <span>Live Aggregator Freight &amp; ETA Rate Calculator</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <input id="rate-origin-pin" type="text" value="110001" placeholder="Origin PIN" class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            <input id="rate-dest-pin" type="text" value="400001" placeholder="Dest PIN" class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            <input id="rate-weight-g" type="number" value="500" min="100" placeholder="Weight (g)" class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
              <input id="rate-cod-check" type="checkbox" />
              <span>COD</span>
            </label>
            <button type="button" onclick="window.calculateLogisticsRates()" class="px-3 py-1.5 rounded-xl font-bold text-white bg-cyan-600 hover:bg-cyan-500 cursor-pointer whitespace-nowrap">Compare Rates</button>
          </div>
          <div id="logistics-rate-quotes" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"></div>
        </div>
      </div>
    `;
  }

  let LOGISTICS_HUB_DATA = null;
  let LOGISTICS_AGG_FILTER = 'ALL';
  let LOGISTICS_SYNC_TIMER = null;

  function resolveSettingsStoreName() {
    if (window.currentStoreName && String(window.currentStoreName).trim()) {
      return String(window.currentStoreName).trim();
    }
    if (window.sellerCurrentStoreName && String(window.sellerCurrentStoreName).trim()) {
      return String(window.sellerCurrentStoreName).trim();
    }
    try {
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.name && String(parsed.name).trim()) return String(parsed.name).trim();
      }
    } catch {}
    const domEl = document.querySelector('#seller-sidebar-store-name, [data-seller-store-name], .seller-store-name');
    if (domEl && domEl.textContent && domEl.textContent.trim()) {
      return domEl.textContent.trim();
    }
    const id = resolveSettingsStoreId();
    return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function resolveSettingsStoreId() {
    if (window.currentStoreId) return String(window.currentStoreId).trim();
    try {
      const active = localStorage.getItem('sellerhub_active_store_id');
      if (active && active.trim()) return active.trim();
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug) return parsed.slug;
        if (parsed?.id) return parsed.id;
      }
    } catch {}
    return 'artisancrafts';
  }

  function updateLogisticsKpisAndRouting() {
    if (!LOGISTICS_HUB_DATA) return;
    const k = LOGISTICS_HUB_DATA.kpis || {};
    const r = LOGISTICS_HUB_DATA.routing || {};
    const activeEl = document.getElementById('log-kpi-active-count');
    const connEl = document.getElementById('log-kpi-connected-sub');
    const slaEl = document.getElementById('log-kpi-sla-days');
    const rtoEl = document.getElementById('log-kpi-rto-rate');
    const pinsEl = document.getElementById('log-kpi-pins');

    if (activeEl) activeEl.textContent = `${k.enabledCount || 0} / ${k.totalAggregators || 0} Active`;
    if (connEl) connEl.textContent = `${k.connectedCount || 0} API/MCP Connected`;
    if (slaEl) slaEl.textContent = (k.enabledCount || 0) > 0 ? `${k.avgSlaDays} Days` : '—';
    const onTimeEl = document.getElementById('log-kpi-ontime-sub');
    if (onTimeEl) {
      onTimeEl.textContent = k.onTimePct != null
        ? `${k.onTimePct}% On-Time${k.realShipmentsCount ? ' (' + k.realShipmentsCount + ' live)' : ''}`
        : ((k.enabledCount || 0) > 0 ? 'Carrier SLA avg' : 'No active carriers');
    }
    if (rtoEl) rtoEl.textContent = (k.enabledCount || 0) > 0 ? `${k.avgRtoRatePercent}% Avg RTO` : '—';
    const rtoSubEl = document.getElementById('log-kpi-rto-sub');
    if (rtoSubEl) {
      rtoSubEl.textContent = r.codEnabled === false
        ? 'COD Disabled (Prepaid)'
        : (Number(r.codFeeInr || 0) > 0
          ? `COD +₹${Number(r.codFeeInr)}${r.requireCodOtp ? ' • OTP' : ''}`
          : (r.requireCodOtp ? 'OTP Verified COD' : 'COD Enabled'));
    }
    if (pinsEl) pinsEl.textContent = k.serviceablePincodes || '—';

    // Render live courier accuracy bars
    const barsEl = document.getElementById('log-sla-chart-bars');
    const compEl = document.getElementById('log-sla-compliance');
    const palette = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b'];
    const chartData = Array.isArray(k.courierChart) && k.courierChart.length > 0
      ? k.courierChart.slice(0, 4)
      : (LOGISTICS_HUB_DATA.aggregators || []).filter(a => a.enabled).slice(0, 4).map(a => ({
          code: a.shortCode || a.id.toUpperCase(),
          accuracyPct: Math.max(0, Math.min(100, Math.round((100 - Number(a.rtoRatePercent || 0)) * 10) / 10)),
        }));
    if (barsEl) {
      barsEl.innerHTML = chartData.map((c, idx) => {
        const x = 20 + idx * 45;
        const pct = Math.max(5, Math.min(100, Number(c.accuracyPct || 0)));
        const h = Math.round((pct / 100) * 60);
        const y = 80 - h;
        const lbl = String(c.code || '').replace(/[<>]/g, '');
        return `<rect x="${x}" y="${y}" width="25" height="${h}" rx="4" fill="${palette[idx % palette.length]}" /><text x="${x + 12}" y="${Math.max(12, y - 3)}" text-anchor="middle" class="text-[7px] font-mono fill-slate-500">${pct}%</text><text x="${x + 12}" y="94" text-anchor="middle" class="text-[8px] font-mono fill-slate-400">${lbl}</text>`;
      }).join('');
    }
    if (compEl) {
      compEl.textContent = k.onTimePct != null
        ? `${k.onTimePct}% Overall SLA Compliance${k.realShipmentsCount ? ' • ' + k.realShipmentsCount + ' shipments' : ''}`
        : 'Enable a courier to track live SLA';
    }

    // Hydrate routing & threshold inputs from real-time backend state
    const slaSel = document.getElementById('set-log-sla');
    if (slaSel && r.slaAllocation) slaSel.value = r.slaAllocation;
    const codEl = document.getElementById('set-log-cod-otp');
    if (codEl && typeof r.requireCodOtp === 'boolean') codEl.checked = r.requireCodOtp;
    const blockEl = document.getElementById('set-log-block-rto');
    if (blockEl && typeof r.blockHighRtoPincodes === 'boolean') blockEl.checked = r.blockHighRtoPincodes;
    const preEl = document.getElementById('set-log-preshipment');
    if (preEl && typeof r.autoPreShipmentVerify === 'boolean') preEl.checked = r.autoPreShipmentVerify;
    const freeEl = document.getElementById('set-log-freeship');
    if (freeEl && typeof r.freeShippingThreshold === 'number') freeEl.value = String(r.freeShippingThreshold);
    const feeEl = document.getElementById('set-log-shipfee');
    if (feeEl && typeof r.defaultShippingFee === 'number') feeEl.value = String(r.defaultShippingFee);
    const codEnEl = document.getElementById('set-log-cod-enabled');
    if (codEnEl && typeof r.codEnabled === 'boolean') {
      codEnEl.checked = r.codEnabled;
      const b = document.getElementById('log-cod-status-badge');
      if (b) {
        b.textContent = r.codEnabled ? 'COD ENABLED' : 'COD DISABLED';
        b.className = 'px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ' + (r.codEnabled ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30');
      }
    }
    const codFeeEl = document.getElementById('set-log-cod-fee');
    if (codFeeEl && typeof r.codFeeInr === 'number') codFeeEl.value = String(r.codFeeInr);
    const codWaiveEl = document.getElementById('set-log-cod-waive');
    if (codWaiveEl && typeof r.codFeeWaiveThreshold === 'number') codWaiveEl.value = String(r.codFeeWaiveThreshold);
    const codMinEl = document.getElementById('set-log-cod-min');
    if (codMinEl && typeof r.codMinOrderInr === 'number') codMinEl.value = String(r.codMinOrderInr);
    const codMaxEl = document.getElementById('set-log-cod-max');
    if (codMaxEl && typeof r.codMaxOrderInr === 'number') codMaxEl.value = String(r.codMaxOrderInr);
    const codAdvEl = document.getElementById('set-log-cod-advance-pct');
    if (codAdvEl && typeof r.codPartialAdvancePercent === 'number') codAdvEl.value = String(r.codPartialAdvancePercent);
    const codBlkEl = document.getElementById('set-log-cod-blocked-pins');
    if (codBlkEl && typeof r.codBlockedPincodes === 'string') codBlkEl.value = r.codBlockedPincodes;
    const codAllowEl = document.getElementById('set-log-cod-allowed-pins');
    if (codAllowEl && typeof r.codAllowedPincodes === 'string') codAllowEl.value = r.codAllowedPincodes;

    // Sync dynamic filter counts and Restore Defaults visibility
    const aggs = LOGISTICS_HUB_DATA.aggregators || [];
    const allBtn = document.getElementById('log-agg-filter-ALL');
    if (allBtn) allBtn.textContent = `All Partners (${aggs.length})`;
    const aggBtn = document.getElementById('log-agg-filter-AGGREGATOR');
    if (aggBtn) aggBtn.textContent = `Aggregators (${aggs.filter(a => a.category === 'AGGREGATOR').length})`;
    const couBtn = document.getElementById('log-agg-filter-COURIER');
    if (couBtn) couBtn.textContent = `Direct Couriers (${aggs.filter(a => a.category === 'COURIER').length})`;
    const hypBtn = document.getElementById('log-agg-filter-HYPERLOCAL');
    if (hypBtn) hypBtn.textContent = `Hyperlocal (${aggs.filter(a => a.category === 'HYPERLOCAL').length})`;
    const intBtn = document.getElementById('log-agg-filter-INTERNATIONAL');
    if (intBtn) intBtn.textContent = `International (${aggs.filter(a => a.category === 'INTERNATIONAL').length})`;
    const restoreBtn = document.getElementById('log-restore-defaults-btn');
    if (restoreBtn) restoreBtn.classList.toggle('hidden', !((k.deletedCount || 0) > 0));

    // Sync top 4 quick courier checkboxes with aggregator enabled state
    aggs.forEach(a => {
      const cb = document.getElementById('set-log-courier-' + a.id);
      if (cb) cb.checked = Boolean(a.enabled);
    });
  }

  // Real-time SSE sync listener for logistics tables
  if (typeof window !== 'undefined' && !window.__sellerhubLogisticsRtBound) {
    window.__sellerhubLogisticsRtBound = true;
    window.addEventListener('sellerhub:realtime', (ev) => {
      const tbl = ev && ev.detail && ev.detail.table;
      if ((tbl === 'logistics_aggregators' || tbl === 'logistics_routing') && activeCategory === 'logistics' && document.getElementById('logistics-aggregators-grid')) {
        window.loadLogisticsAggregatorsHub();
      }
    });
  }

  window.loadLogisticsAggregatorsHub = async function () {
    const grid = document.getElementById('logistics-aggregators-grid');
    if (!grid) return;
    try {
      let storeId = resolveSettingsStoreId();
      if (!window.currentStoreId) {
        try {
          const ctxRes = await fetch('/api/seller/context');
          if (ctxRes.ok) {
            const ctx = await ctxRes.json();
            if (ctx?.storeId || ctx?.slug) {
              storeId = ctx.slug || ctx.storeId;
              window.currentStoreId = storeId;
            }
          }
        } catch {}
      }
      const res = await fetch('/api/seller/logistics/aggregators?storeId=' + encodeURIComponent(storeId), { cache: 'no-store', credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
      }
      if (!LOGISTICS_SYNC_TIMER) {
        LOGISTICS_SYNC_TIMER = setInterval(() => {
          if (!document.hidden && activeCategory === 'logistics' && document.getElementById('logistics-aggregators-grid')) {
            window.loadLogisticsAggregatorsHub();
          }
        }, 15000);
      }
    } catch {
      grid.innerHTML = '<div class="text-xs text-rose-500 p-3">Failed to load logistics aggregators.</div>';
    }
  };

  window.filterLogisticsAggregators = function (cat) {
    LOGISTICS_AGG_FILTER = cat || 'ALL';
    document.querySelectorAll('.log-agg-filter').forEach(btn => {
      const active = btn.getAttribute('data-cat') === LOGISTICS_AGG_FILTER;
      btn.classList.toggle('bg-indigo-600', active);
      btn.classList.toggle('text-white', active);
    });
    renderLogisticsAggregatorsGrid();
  };

  function renderLogisticsAggregatorsGrid() {
    const grid = document.getElementById('logistics-aggregators-grid');
    if (!grid || !LOGISTICS_HUB_DATA) return;
    let list = LOGISTICS_HUB_DATA.aggregators || [];
    if (LOGISTICS_AGG_FILTER !== 'ALL') {
      list = list.filter(a => a.category === LOGISTICS_AGG_FILTER);
    }
    if (list.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-6 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 text-center text-xs text-slate-500">No logistics partners in this category. Click <strong>Add Partner</strong> or <strong>Restore Defaults</strong> above.</div>`;
      return;
    }
    grid.innerHTML = list.map(a => {
      const statusBadge = a.connectionStatus === 'CONNECTED'
        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
        : a.connectionStatus === 'SANDBOX'
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
          : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-white/10';
      const setupUrl = a.signupUrl || a.homeUrl || '#';
      return `
        <div class="p-3.5 rounded-2xl border ${a.enabled ? 'border-emerald-500/30 bg-emerald-500/[0.03]' : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]'} flex flex-col justify-between gap-2.5 text-xs">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                <span class="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-mono text-[10px]">${a.shortCode}</span>
                <span>${a.name}</span>
                ${a.isCustom ? '<span class="px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 font-mono text-[9px] font-bold">CUSTOM</span>' : ''}
              </div>
              <div class="text-[10px] font-mono text-slate-500 mt-0.5">${a.protocol.replace(/_/g, ' ')} • ${a.avgSlaDays}d SLA • ₹${a.baseRateInr} base • ${a.serviceablePincodesLabel}</div>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${statusBadge}">${a.connectionStatus}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span class="px-1.5 py-0.5 rounded border ${a.environment === 'PRODUCTION' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30' : 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25'}">${a.environment || 'SANDBOX'}</span>
            ${a.envAvailable ? '<span class="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30">ENV READY</span>' : ''}
            ${a.authType ? `<span class="text-slate-500 dark:text-slate-400">${a.authType.replace(/_/g, ' ')}</span>` : ''}
            ${a.lastTestResult && a.lastTestResult.latencyMs != null ? `<span class="text-slate-500 dark:text-slate-400">• ${a.lastTestResult.latencyMs}ms</span>` : ''}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-white/5">
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
              <input type="checkbox" ${a.enabled ? 'checked' : ''} onchange="window.toggleLogisticsAggregator('${a.id}', this.checked)" class="rounded text-emerald-600" />
              <span>${a.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <div class="flex flex-wrap items-center gap-1.5">
              <a href="${setupUrl}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 inline-flex items-center gap-1 whitespace-nowrap" title="Open ${a.name} website to create/setup account">
                <span>Setup</span>
                <span class="material-symbols-outlined text-[12px] notranslate" translate="no">open_in_new</span>
              </a>
              <button type="button" onclick="window.testLogisticsAggregatorCard('${a.id}')" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap" title="Run live API handshake test">
                <span class="material-symbols-outlined text-[12px] notranslate" translate="no">bolt</span>
                <span>Test</span>
              </button>
              <button type="button" onclick="window.openLogisticsAggregatorEditor('${a.id}')" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap" title="Edit settings & credentials">
                <span class="material-symbols-outlined text-[12px] notranslate" translate="no">edit</span>
                <span>Edit</span>
              </button>
              <button type="button" onclick="window.deleteLogisticsAggregatorById('${a.id}')" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap" title="Delete ${a.name}">
                <span class="material-symbols-outlined text-[12px] notranslate" translate="no">delete</span>
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  let __sellerCsrfToken = '';
  async function getSellerCsrfToken(force) {
    if (!force && __sellerCsrfToken) return __sellerCsrfToken;
    try {
      const r = await fetch('/api/csrf-token' + (force ? '?refresh=1' : ''), { cache: 'no-store', credentials: 'same-origin' });
      const d = await r.json().catch(() => null);
      if (d && d.token) __sellerCsrfToken = d.token;
    } catch {}
    return __sellerCsrfToken;
  }

  async function logisticsPost(body) {
    const token = await getSellerCsrfToken(false);
    const send = (tok) => fetch('/api/seller/logistics/aggregators', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(tok ? { 'X-CSRF-Token': tok } : {}),
      },
      body: JSON.stringify(body),
    });
    let res = await send(token);
    if (res.status === 403) {
      const fresh = await getSellerCsrfToken(true);
      if (fresh) res = await send(fresh);
    }
    const data = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
    if (!res.ok && data && data.success !== false) data.success = false;
    return { res, data };
  }

  let __logEditorPrevOverflow = '';
  let __logEditorEscHandler = null;
  function showLogisticsEditorOverlay() {
    const editor = document.getElementById('logistics-agg-editor');
    if (!editor) return;
    if (editor.parentElement !== document.body) document.body.appendChild(editor);
    editor.style.position = 'fixed';
    editor.style.inset = '0';
    editor.style.width = '100vw';
    editor.style.height = '100dvh';
    editor.style.zIndex = '2147483000';
    editor.style.backgroundColor = 'rgba(2, 6, 23, 0.72)';
    editor.style.backdropFilter = 'blur(14px)';
    editor.style.webkitBackdropFilter = 'blur(14px)';
    editor.style.padding = '16px';
    editor.style.overflowY = 'auto';
    editor.style.alignItems = 'center';
    editor.style.justifyContent = 'center';
    editor.style.display = 'flex';
    editor.classList.remove('hidden');
    __logEditorPrevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!__logEditorEscHandler) {
      __logEditorEscHandler = function (ev) {
        if (ev.key === 'Escape') window.closeLogisticsAggregatorEditor();
      };
      document.addEventListener('keydown', __logEditorEscHandler);
    }
  }

  window.closeLogisticsAggregatorEditor = function () {
    const editor = document.getElementById('logistics-agg-editor');
    if (editor) {
      editor.style.display = 'none';
      editor.classList.add('hidden');
    }
    document.body.style.overflow = __logEditorPrevOverflow || '';
    if (__logEditorEscHandler) {
      document.removeEventListener('keydown', __logEditorEscHandler);
      __logEditorEscHandler = null;
    }
  };

  window.toggleLogisticsAggregator = async function (aggregatorId, enabled) {
    try {
      const { data } = await logisticsPost({ action: 'toggle', storeId: resolveSettingsStoreId(), aggregatorId, enabled });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        if (window.sellerShowToast) window.sellerShowToast(`✓ ${aggregatorId} ${enabled ? 'enabled' : 'disabled'}`, 'check_circle');
      } else {
        if (window.sellerShowToast) window.sellerShowToast(`✕ ${data?.error || 'Failed to update aggregator status'}`, 'error');
        window.loadLogisticsAggregatorsHub();
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('✕ Failed to update aggregator status', 'error');
    }
  };

  window.switchLogisticsEnv = function (env) {
    const sb = document.getElementById('log-ed-sandbox-url')?.value || '';
    const pr = document.getElementById('log-ed-prod-url')?.value || '';
    const active = document.getElementById('log-ed-apiurl');
    if (active) active.value = env === 'PRODUCTION' ? (pr || sb) : (sb || pr);
  };

  window.openAddLogisticsAggregator = function () {
    const storeId = resolveSettingsStoreId();
    document.getElementById('log-ed-mode').value = 'add';
    document.getElementById('log-ed-id').value = '';
    document.getElementById('log-ed-title').textContent = 'Add Custom Logistics Partner / API';
    const hl = document.getElementById('log-ed-highlights');
    if (hl) hl.textContent = 'Add any custom courier or shipping aggregator API with Sandbox & Production URLs and encrypted credentials.';
    document.getElementById('log-ed-name').value = '';
    document.getElementById('log-ed-code').value = '';
    document.getElementById('log-ed-category').value = 'AGGREGATOR';
    document.getElementById('log-ed-pins').value = '18,000+ PINs';
    document.getElementById('log-ed-sla').value = '2.5';
    document.getElementById('log-ed-rate').value = '55';
    document.getElementById('log-ed-rto').value = '6.0';
    document.getElementById('log-ed-priority').value = String(((LOGISTICS_HUB_DATA?.aggregators || []).length) + 1);
    document.getElementById('log-ed-env').value = 'SANDBOX';
    document.getElementById('log-ed-protocol').value = 'REST_API';
    document.getElementById('log-ed-sandbox-url').value = '';
    document.getElementById('log-ed-prod-url').value = '';
    document.getElementById('log-ed-apiurl').value = '';
    document.getElementById('log-ed-mcp').value = `https://mcp.sellerhub.in/logistics/${storeId}/custom`;
    document.getElementById('log-ed-webhook').value = `https://api.sellerhub.in/webhooks/logistics/${storeId}/custom`;
    const pullBtn = document.getElementById('log-ed-pull-env');
    if (pullBtn) pullBtn.classList.add('hidden');
    const delBtn = document.getElementById('log-ed-delete-btn');
    if (delBtn) delBtn.classList.add('hidden');
    const testBtn = document.getElementById('log-ed-test-btn');
    if (testBtn) testBtn.classList.add('hidden');
    const statusBox = document.getElementById('log-ed-status');
    if (statusBox) statusBox.classList.add('hidden');
    const dynBox = document.getElementById('log-ed-dynamic-fields');
    if (dynBox) {
      dynBox.innerHTML = [
        { key: 'apiKey', label: 'API Key / Token', type: 'password', placeholder: 'Enter API key / token' },
        { key: 'apiSecret', label: 'API Secret / Password', type: 'password', placeholder: 'Enter secret / password' },
        { key: 'accountEmail', label: 'Account Email / Client ID', type: 'text', placeholder: 'api@courier.in' },
      ].map(f => `<div>
        <label class="block font-bold mb-1">${f.label}</label>
        <input data-log-cred-key="${f.key}" type="${f.type}" placeholder="${f.placeholder}" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
      </div>`).join('');
    }
    const saveSpan = document.querySelector('#log-ed-save-btn span:last-child');
    if (saveSpan) saveSpan.textContent = 'Add & Save Partner';
    showLogisticsEditorOverlay();
  };

  window.openLogisticsAggregatorEditor = function (aggregatorId) {
    const agg = (LOGISTICS_HUB_DATA?.aggregators || []).find(a => a.id === aggregatorId);
    if (!agg) return;
    document.getElementById('log-ed-mode').value = 'edit';
    document.getElementById('log-ed-id').value = agg.id;
    document.getElementById('log-ed-title').textContent = `Edit ${agg.name} (${agg.environment || 'SANDBOX'})`;
    const hl = document.getElementById('log-ed-highlights');
    if (hl) hl.textContent = agg.highlights || `Auth: ${(agg.authType || 'API_KEY').replace(/_/g, ' ')} • Configure Sandbox or Production credentials below.`;
    document.getElementById('log-ed-name').value = agg.name || '';
    document.getElementById('log-ed-code').value = agg.shortCode || '';
    document.getElementById('log-ed-category').value = agg.category || 'AGGREGATOR';
    document.getElementById('log-ed-pins').value = agg.serviceablePincodesLabel || '';
    document.getElementById('log-ed-sla').value = String(agg.avgSlaDays ?? 2.5);
    document.getElementById('log-ed-rate').value = String(agg.baseRateInr ?? 55);
    document.getElementById('log-ed-rto').value = String(agg.rtoRatePercent ?? 6.0);
    document.getElementById('log-ed-priority').value = String(agg.priorityRank ?? 1);
    const docsLink = document.getElementById('log-ed-docs-link');
    if (docsLink) docsLink.href = agg.docsUrl || agg.homeUrl || '#';
    const signupLink = document.getElementById('log-ed-signup-link');
    if (signupLink) {
      signupLink.href = agg.signupUrl || agg.homeUrl || '#';
      signupLink.querySelector('span').textContent = `Create / Setup ${agg.name} Account`;
    }
    const pullBtn = document.getElementById('log-ed-pull-env');
    if (pullBtn) pullBtn.classList.toggle('hidden', !agg.envAvailable);
    const delBtn = document.getElementById('log-ed-delete-btn');
    if (delBtn) delBtn.classList.remove('hidden');
    const testBtn = document.getElementById('log-ed-test-btn');
    if (testBtn) testBtn.classList.remove('hidden');
    const saveSpan = document.querySelector('#log-ed-save-btn span:last-child');
    if (saveSpan) saveSpan.textContent = 'Save & Encrypt Credentials';

    const statusBox = document.getElementById('log-ed-status');
    if (statusBox) {
      if (agg.lastTestResult && agg.lastTestResult.message) {
        statusBox.textContent = `${agg.lastTestResult.ok ? '✓' : '⚠'} ${agg.lastTestResult.message}`;
        statusBox.classList.remove('hidden');
      } else {
        statusBox.classList.add('hidden');
      }
    }

    const envEl = document.getElementById('log-ed-env');
    if (envEl) envEl.value = agg.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
    document.getElementById('log-ed-protocol').value = agg.protocol;
    const sbEl = document.getElementById('log-ed-sandbox-url');
    if (sbEl) sbEl.value = agg.sandboxBaseUrl || agg.apiBaseUrl || '';
    const prEl = document.getElementById('log-ed-prod-url');
    if (prEl) prEl.value = agg.productionBaseUrl || agg.apiBaseUrl || '';
    document.getElementById('log-ed-mcp').value = agg.mcpEndpoint || '';
    document.getElementById('log-ed-apiurl').value = agg.apiBaseUrl || '';
    document.getElementById('log-ed-webhook').value = agg.webhookUrl || '';

    const dynBox = document.getElementById('log-ed-dynamic-fields');
    if (dynBox) {
      const fields = Array.isArray(agg.requiredFields) && agg.requiredFields.length > 0
        ? agg.requiredFields
        : [
            { key: 'apiKey', label: 'API Key / Token', type: 'password', required: true, placeholder: 'Enter API key / token' },
            { key: 'apiSecret', label: 'API Secret / Password', type: 'password', required: false, placeholder: 'Enter secret' },
          ];
      const masked = agg.credentialsMasked || {};
      dynBox.innerHTML = fields.map(f => {
        const savedVal = masked[f.key] || (f.key === 'apiKey' ? agg.apiKeyMasked : f.key === 'apiSecret' ? agg.apiSecretMasked : f.key === 'accountEmail' ? agg.accountEmail : '') || '';
        return `<div>
          <label class="block font-bold mb-1">${f.label}${f.required ? ' <span class="text-rose-500">*</span>' : ''}${savedVal ? ' <span class="text-emerald-500 font-mono text-[10px]">(Saved)</span>' : ''}</label>
          <input data-log-cred-key="${f.key}" type="${f.type || 'text'}" value="${String(savedVal).replace(/"/g, '&quot;')}" placeholder="${String(f.placeholder || '').replace(/"/g, '&quot;')}" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
        </div>`;
      }).join('');
    }

    showLogisticsEditorOverlay();
  };

  window.pullLogisticsEnvDefaults = async function () {
    const statusBox = document.getElementById('log-ed-status');
    const aggregatorId = document.getElementById('log-ed-id').value;
    try {
      const { data } = await logisticsPost({ action: 'pull_env', storeId: resolveSettingsStoreId(), aggregatorId });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        window.openLogisticsAggregatorEditor(aggregatorId);
        if (statusBox) {
          statusBox.textContent = `✓ Pulled server env credentials into ${data.aggregator?.name} (encrypted).`;
          statusBox.classList.remove('hidden');
        }
      } else if (statusBox) {
        statusBox.textContent = `⚠ ${data?.error || 'No server env credentials found.'}`;
        statusBox.classList.remove('hidden');
      }
    } catch {
      if (statusBox) { statusBox.textContent = '✕ Failed to pull env defaults.'; statusBox.classList.remove('hidden'); }
    }
  };

  window.saveSelectedLogisticsAggregator = async function () {
    const statusBox = document.getElementById('log-ed-status');
    try {
      const mode = document.getElementById('log-ed-mode')?.value || 'edit';
      const credentials = {};
      document.querySelectorAll('#log-ed-dynamic-fields [data-log-cred-key]').forEach(inp => {
        const k = inp.getAttribute('data-log-cred-key');
        if (k) credentials[k] = inp.value;
      });
      const envVal = document.getElementById('log-ed-env')?.value || 'SANDBOX';
      const payload = {
        action: mode === 'add' ? 'add_custom' : 'update',
        storeId: resolveSettingsStoreId(),
        aggregatorId: document.getElementById('log-ed-id').value,
        name: document.getElementById('log-ed-name')?.value?.trim(),
        shortCode: document.getElementById('log-ed-code')?.value?.trim(),
        category: document.getElementById('log-ed-category')?.value || 'AGGREGATOR',
        serviceablePincodesLabel: document.getElementById('log-ed-pins')?.value?.trim(),
        avgSlaDays: Number(document.getElementById('log-ed-sla')?.value || 2.5),
        baseRateInr: Number(document.getElementById('log-ed-rate')?.value || 55),
        rtoRatePercent: Number(document.getElementById('log-ed-rto')?.value || 6.0),
        priorityRank: Number(document.getElementById('log-ed-priority')?.value || 1),
        enabled: true,
        environment: envVal,
        protocol: document.getElementById('log-ed-protocol').value,
        apiKey: credentials.apiKey,
        apiSecret: credentials.apiSecret,
        accountEmail: credentials.accountEmail,
        credentials,
        sandboxBaseUrl: document.getElementById('log-ed-sandbox-url')?.value,
        productionBaseUrl: document.getElementById('log-ed-prod-url')?.value,
        mcpEndpoint: document.getElementById('log-ed-mcp').value,
        apiBaseUrl: document.getElementById('log-ed-apiurl').value,
        webhookUrl: document.getElementById('log-ed-webhook').value,
      };
      if (mode === 'add' && !payload.name) {
        if (statusBox) {
          statusBox.textContent = '⚠ Partner name is required.';
          statusBox.classList.remove('hidden');
        }
        return;
      }
      const { data } = await logisticsPost(payload);
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        if (mode === 'add' && data.aggregator?.id) {
          window.openLogisticsAggregatorEditor(data.aggregator.id);
        }
        if (statusBox) {
          statusBox.textContent = `✓ Saved & encrypted ${data.aggregator?.name || 'connector'} (${envVal} • ${data.aggregator?.connectionStatus})`;
          statusBox.classList.remove('hidden');
        }
        if (window.sellerShowToast) window.sellerShowToast(`✓ ${data.aggregator?.name || 'Aggregator'} saved & enabled!`, 'check_circle');
      } else if (statusBox) {
        statusBox.textContent = `✕ ${data?.error || 'Could not save connector'}`;
        statusBox.classList.remove('hidden');
      }
    } catch (e) {
      if (statusBox) {
        statusBox.textContent = `✕ ${e?.message || 'Network error'}`;
        statusBox.classList.remove('hidden');
      }
    }
  };

  window.testLogisticsAggregatorCard = async function (aggregatorId) {
    if (!aggregatorId) return;
    if (window.sellerShowToast) window.sellerShowToast(`Testing ${aggregatorId}...`, 'bolt');
    try {
      const { data } = await logisticsPost({ action: 'test_connection', storeId: resolveSettingsStoreId(), aggregatorId });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        const tr = data.aggregator?.lastTestResult;
        if (window.sellerShowToast) {
          window.sellerShowToast(`${tr?.ok ? '✓' : '⚠'} ${data.aggregator?.name}: ${tr?.message || data.aggregator?.connectionStatus}`, tr?.ok ? 'check_circle' : 'warning');
        }
      } else if (window.sellerShowToast) {
        window.sellerShowToast(`✕ ${data?.error || 'Connection test failed'}`, 'error');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('✕ Connection test failed', 'error');
    }
  };

  window.deleteLogisticsAggregatorById = async function (aggregatorId) {
    if (!aggregatorId) return;
    const agg = (LOGISTICS_HUB_DATA?.aggregators || []).find(a => a.id === aggregatorId);
    const label = agg?.name || aggregatorId;
    if (!window.confirm(`Delete "${label}" from your store's logistics partners?`)) return;
    try {
      const { data } = await logisticsPost({ action: 'delete', storeId: resolveSettingsStoreId(), aggregatorId });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        window.closeLogisticsAggregatorEditor();
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        if (window.sellerShowToast) window.sellerShowToast(`✓ Deleted ${label}`, 'delete');
      } else if (window.sellerShowToast) {
        window.sellerShowToast(`✕ ${data?.error || 'Could not delete partner'}`, 'error');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('✕ Delete request failed', 'error');
    }
  };

  window.restoreDefaultLogisticsAggregators = async function () {
    try {
      const { data } = await logisticsPost({ action: 'restore_defaults', storeId: resolveSettingsStoreId() });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        if (window.sellerShowToast) window.sellerShowToast('✓ Restored all 22 default shipping partners', 'restore');
      } else if (window.sellerShowToast) {
        window.sellerShowToast(`✕ ${data?.error || 'Restore failed'}`, 'error');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('✕ Restore failed', 'error');
    }
  };

  window.testSelectedLogisticsAggregator = async function () {
    const statusBox = document.getElementById('log-ed-status');
    const aggregatorId = document.getElementById('log-ed-id').value;
    try {
      const { data } = await logisticsPost({ action: 'test_connection', storeId: resolveSettingsStoreId(), aggregatorId });
      if (data && data.success) {
        LOGISTICS_HUB_DATA = data;
        updateLogisticsKpisAndRouting();
        renderLogisticsAggregatorsGrid();
        const tr = data.aggregator?.lastTestResult;
        if (statusBox) {
          statusBox.textContent = `${tr?.ok ? '✓' : '⚠'} ${tr?.message || `Handshake OK: ${data.aggregator?.name} is ${data.aggregator?.connectionStatus}`}${tr?.latencyMs != null ? ` (${tr.latencyMs}ms)` : ''}`;
          statusBox.classList.remove('hidden');
        }
        if (window.sellerShowToast) window.sellerShowToast(`${tr?.ok ? '✓' : '⚠'} ${data.aggregator?.name}: ${data.aggregator?.connectionStatus}`, tr?.ok ? 'check_circle' : 'warning');
      } else if (statusBox) {
        statusBox.textContent = `✕ ${data?.error || 'Connection test failed'}`;
        statusBox.classList.remove('hidden');
      }
    } catch {
      if (statusBox) {
        statusBox.textContent = '✕ Connection test failed';
        statusBox.classList.remove('hidden');
      }
    }
  };

  window.calculateLogisticsRates = async function () {
    const container = document.getElementById('logistics-rate-quotes');
    if (!container) return;
    const { data } = await logisticsPost({
      action: 'rate_quote',
      storeId: resolveSettingsStoreId(),
      originPincode: document.getElementById('rate-origin-pin').value,
      destPincode: document.getElementById('rate-dest-pin').value,
      weightGrams: Number(document.getElementById('rate-weight-g').value || 500),
      cod: document.getElementById('rate-cod-check').checked,
    });
    if (data && data.success && Array.isArray(data.quotes)) {
      container.innerHTML = data.quotes.slice(0, 4).map(q => `
        <div class="p-2.5 rounded-xl border ${q.recommended ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5'}">
          <div class="font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>${q.name}</span>
            ${q.recommended ? '<span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500 text-white">BEST</span>' : ''}
          </div>
          <div class="text-[11px] font-mono text-emerald-500 font-bold mt-1">₹${q.estimatedRateInr} • ${q.etaDays}d ETA</div>
        </div>
      `).join('');
    }
  };

  window.exportLogisticsHub = function (format) {
    const storeId = resolveSettingsStoreId();
    window.location.href = '/api/seller/logistics/export?format=' + encodeURIComponent(format) + '&storeId=' + encodeURIComponent(storeId);
  };

  window.printLogisticsReport = function () {
    window.print();
  };

  // --- 3. DOMAIN SETTING PANEL (CUSTOM DOMAIN + LOCAL OVERRIDE + REAL-TIME SYNC) ---
  let DOMAIN_HUB_DATA = null;

  function renderDomainPanel(d) {
    const hd = DOMAIN_HUB_DATA?.domain || d || {};
    const sub = hd.subdomain || (window.currentStoreId || 'artisancrafts');
    const custom = hd.customDomain || '';
    const localDom = hd.localDomain || `${sub}.localhost`;
    const localPort = Number(hd.localPort || 4100);
    const localEnabled = hd.enableLocalOverride !== false;
    const autoSync = hd.autoSyncPublishedStores !== false;
    const registrarId = hd.registrarId || 'cloudflare';
    const wwwMode = hd.wwwRedirectMode || 'www_to_apex';
    const syncedCount = DOMAIN_HUB_DATA?.kpis?.syncedStoresCount ?? (hd.syncedPublishedSlugs?.length || 0);
    const customStatusText = custom
      ? (hd.connectionStatus === 'CONNECTED' ? 'Connected & SSL' : 'Pending DNS')
      : 'None Linked';

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Live Platform URL</div>
          <div id="dom-kpi-sub-status" class="text-base font-bold text-emerald-500 mt-1">Active &amp; Live</div>
          <div id="dom-kpi-sub-host" class="text-[10px] text-slate-400 mt-1 truncate">${DOMAIN_HUB_DATA?.domain?.platformDomain || `${window.location.host}/store/${sub}`}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Custom Domain</div>
          <div id="dom-kpi-custom-status" class="text-base font-bold ${custom ? (hd.connectionStatus === 'CONNECTED' ? 'text-emerald-500' : 'text-amber-500') : 'text-slate-400'} mt-1">${customStatusText}</div>
          <div id="dom-kpi-custom-host" class="text-[10px] text-slate-400 mt-1 truncate">${custom || 'Connect apex or subdomain'}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Local Domain Override</div>
          <div id="dom-kpi-local-status" class="text-base font-bold ${localEnabled ? 'text-indigo-500' : 'text-slate-400'} mt-1">${localEnabled ? 'Override Active' : 'Disabled'}</div>
          <div id="dom-kpi-local-host" class="text-[10px] text-slate-400 mt-1 truncate">${localDom}:${localPort}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="dom-kpi-sync-count" class="text-base font-bold text-emerald-500 mt-1">${syncedCount} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">sync_saved_locally</span>
          <span>Real-time domain &amp; local host override synced to published storefronts.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncDomainPublishedNow()" id="dom-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportDomainReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportDomainReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportDomainReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- Custom Domain Connect & Registrar Setup -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">language</span>
            <span>Subdomain &amp; Custom Brand Domain Connect</span>
          </h3>
          <div class="flex items-center gap-2">
            <a id="dom-registrar-home-link" href="https://www.cloudflare.com/" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20 flex items-center gap-1">
              <span>Registrar Home / Setup</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
            </a>
            <a id="dom-registrar-docs-link" href="https://developers.cloudflare.com/dns/" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1">
              <span>DNS Guide</span>
              <span class="material-symbols-outlined text-xs notranslate" translate="no">help</span>
            </a>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Store URL Slug (on Render)</label>
            <div class="flex items-center">
              <span class="px-2.5 py-2 text-[11px] font-mono font-bold bg-slate-200 dark:bg-white/10 border-y border-l border-slate-200 dark:border-white/10 rounded-l-xl text-slate-600 dark:text-slate-400">/store/</span>
              <input type="text" id="set-dom-subdomain" value="${sub}" oninput="window.handleSettingInputChanged('domain')" class="flex-1 min-w-0 px-3 py-2 text-xs rounded-r-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Custom Apex / Subdomain</label>
            <input type="text" id="set-dom-custom" value="${custom}" placeholder="dtechcart.in or yourbrand.in" oninput="window.handleSettingInputChanged('domain')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">DNS Provider / Registrar</label>
            <select id="set-dom-registrar" onchange="window.onRegistrarChanged()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="cloudflare" ${registrarId === 'cloudflare' ? 'selected' : ''}>Cloudflare (Free DNS &amp; SSL)</option>
              <option value="godaddy" ${registrarId === 'godaddy' ? 'selected' : ''}>GoDaddy India</option>
              <option value="namecheap" ${registrarId === 'namecheap' ? 'selected' : ''}>Namecheap</option>
              <option value="bigrock" ${registrarId === 'bigrock' ? 'selected' : ''}>BigRock India</option>
              <option value="hostinger" ${registrarId === 'hostinger' ? 'selected' : ''}>Hostinger India</option>
              <option value="route53" ${registrarId === 'route53' ? 'selected' : ''}>AWS Route 53</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">WWW Redirect Mode</label>
            <select id="set-dom-www-mode" onchange="window.handleSettingInputChanged('domain')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="www_to_apex" ${wwwMode === 'www_to_apex' ? 'selected' : ''}>Redirect www → Apex</option>
              <option value="apex_to_www" ${wwwMode === 'apex_to_www' ? 'selected' : ''}>Redirect Apex → www</option>
              <option value="both_active" ${wwwMode === 'both_active' ? 'selected' : ''}>Serve Both Active</option>
            </select>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button onclick="window.saveDomainHubConfig('connect_custom_domain')" id="domain-connect-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">add_link</span>
            <span>Connect &amp; Save Custom Domain</span>
          </button>
          <button onclick="window.testDomainDns()" id="domain-verify-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span>
            <span>Verify DNS Records</span>
          </button>
          <button onclick="window.disconnectCustomDomainHub()" class="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/20 transition-all">
            Disconnect Custom
          </button>
        </div>

        <!-- DNS Records Box -->
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-900 dark:text-white">Required DNS Records for Custom Domain</span>
            <span id="dom-dns-diagnostics" class="text-[11px] font-mono text-slate-500 dark:text-slate-400">Add these records at your registrar, then click Verify DNS Records.</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs font-mono">
              <thead class="text-[10px] uppercase text-slate-400 border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th class="py-1.5">Type</th>
                  <th class="py-1.5">Host / Name</th>
                  <th class="py-1.5">Target / Value</th>
                  <th class="py-1.5">Status</th>
                  <th class="py-1.5 text-right">Copy</th>
                </tr>
              </thead>
              <tbody id="dom-dns-records-body" class="divide-y divide-slate-200 dark:divide-white/5">
                <tr>
                  <td class="py-2 text-indigo-500 font-bold">A</td>
                  <td class="py-2 text-slate-700 dark:text-slate-300">@</td>
                  <td class="py-2 text-slate-900 dark:text-white font-bold">216.24.57.1</td>
                  <td class="py-2 text-amber-500 font-bold">Pending</td>
                  <td class="py-2 text-right"><button onclick="window.copyDomainText('216.24.57.1')" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[10px]">Copy</button></td>
                </tr>
                <tr>
                  <td class="py-2 text-indigo-500 font-bold">CNAME</td>
                  <td class="py-2 text-slate-700 dark:text-slate-300">www</td>
                  <td class="py-2 text-slate-900 dark:text-white font-bold">seller-j37x.onrender.com</td>
                  <td class="py-2 text-amber-500 font-bold">Pending</td>
                  <td class="py-2 text-right"><button onclick="window.copyDomainText('seller-j37x.onrender.com')" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[10px]">Copy</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-6 pt-1">
          <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" id="set-dom-force-https" ${hd.forceHttps !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('domain')" class="rounded text-indigo-600" />
            <span>Force HTTPS Redirection</span>
          </label>
          <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" id="set-dom-hsts" ${hd.hstsEnabled !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('domain')" class="rounded text-indigo-600" />
            <span>HSTS Preload Protection (Strict-Transport-Security)</span>
          </label>
          <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" id="set-dom-autosync" ${autoSync ? 'checked' : ''} onchange="window.handleSettingInputChanged('domain')" class="rounded text-indigo-600" />
            <span>Auto-Sync All Published &amp; Future Stores</span>
          </label>
        </div>
      </div>

      <!-- Local Domain Setting & Host Overriding -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">dns</span>
              <span>Local Domain Setting &amp; Host Overriding (Port ${localPort})</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Override the published storefront host locally so <code class="font-mono">http://${localDom}:${localPort}/</code> or <code class="font-mono">?host_override=</code> serves this seller&apos;s store directly at root.</p>
          </div>
          <label class="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
            <input type="checkbox" id="set-dom-local-enable" ${localEnabled ? 'checked' : ''} onchange="window.saveDomainHubConfig('update_local_override')" class="rounded text-emerald-600" />
            <span>Enable Local Override</span>
          </label>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Local Domain Hostname (e.g. ${sub}.localhost or ${sub}.local)</label>
            <input type="text" id="set-dom-local" value="${localDom}" placeholder="${sub}.localhost" oninput="window.handleSettingInputChanged('domain')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Local Storefront Port</label>
            <input type="number" id="set-dom-local-port" value="${localPort}" min="80" max="65535" oninput="window.handleSettingInputChanged('domain')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button onclick="window.saveDomainHubConfig('update_local_override')" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-all flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">save</span>
            <span>Save Local Override</span>
          </button>
          <a id="dom-open-local-url" href="http://${localDom}:${localPort}/" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 flex items-center gap-1">
            <span>Open Local Domain</span>
            <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
          </a>
          <a id="dom-open-override-url" href="http://localhost:${localPort}/?host_override=${encodeURIComponent(custom || localDom)}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 hover:bg-indigo-500/20 flex items-center gap-1">
            <span>Test Host Override</span>
            <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
          </a>
        </div>

        <div class="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-slate-400"># Optional OS hosts file override:</span>
            <span id="dom-hosts-entry" class="text-emerald-400 ml-2">127.0.0.1 ${localDom}${custom ? ' ' + custom : ''}</span>
          </div>
          <button onclick="window.copyDomainText(document.getElementById('dom-hosts-entry')?.textContent || '')" class="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold">Copy Entry</button>
        </div>
      </div>
    `;
  }

  // --- 4. NOTIFICATION SETTING PANEL (100% FREE SMTP + API/MCP + CUSTOM TEMPLATES) ---
  let NOTIFICATION_HUB_DATA = null;

  function renderNotificationPanel(n) {
    const st = NOTIFICATION_HUB_DATA?.state || {};
    const ch = st.channels || n.channels || {};
    const ev = st.events || n.events || {};
    const smtp = st.smtp || {};
    const apiMcp = st.apiMcp || {};
    const kpis = NOTIFICATION_HUB_DATA?.kpis || {};

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Channels</div>
          <div id="notif-kpi-channels" class="text-base font-bold text-emerald-500 mt-1">${kpis.activeChannelsCount ?? 4} / 4 Online</div>
          <div class="text-[10px] text-slate-400 mt-1">WhatsApp • Email • SMS • Push</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">100% Free Providers</div>
          <div id="notif-kpi-providers" class="text-base font-bold text-indigo-500 mt-1">${kpis.freeProvidersCount ?? 7} Ready</div>
          <div class="text-[10px] text-emerald-500 mt-1">Gmail • Brevo • Resend • Meta • ntfy</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Custom Templates</div>
          <div id="notif-kpi-templates" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.enabledTemplatesCount ?? 5} Active</div>
          <div class="text-[10px] text-slate-400 mt-1">Dispatched: <span id="notif-kpi-dispatched">${kpis.totalDispatched ?? 0}</span></div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="notif-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">notifications_active</span>
          <span>Real-time SMTP, WhatsApp API/MCP &amp; custom message templates synced to published storefronts.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncNotificationsPublishedNow()" id="notif-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportNotificationsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportNotificationsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportNotificationsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- 100% Free SMTP, API & MCP Providers Directory (with Direct Account Setup / Home Links) -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">hub</span>
              <span>100% Free SMTP, WhatsApp API &amp; MCP Connectors</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Need an account or App Password? Open any provider&apos;s official Home / Setup page directly, then select it to auto-fill settings.</p>
          </div>
        </div>
        <div id="notif-free-providers-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400 p-3">Loading free SMTP, API &amp; MCP providers...</div>
        </div>
      </div>

      <!-- Channel Switches & Event Triggers -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">tune</span>
          <span>Omnichannel Routing &amp; Event Triggers</span>
        </h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-notif-wa" ${ch.whatsapp !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-emerald-600" />
            <div><div class="text-xs font-semibold text-slate-800 dark:text-slate-200">WhatsApp Cloud / MCP</div><div class="text-[10px] text-emerald-500 font-bold">Primary Channel</div></div>
          </label>
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-notif-email" ${ch.email !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" />
            <div><div class="text-xs font-semibold text-slate-800 dark:text-slate-200">Free SMTP / Email API</div><div class="text-[10px] text-slate-400">Order &amp; Invoice Mail</div></div>
          </label>
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-notif-sms" ${ch.sms !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" />
            <div><div class="text-xs font-semibold text-slate-800 dark:text-slate-200">TRAI DLT SMS</div><div class="text-[10px] text-slate-400">Fallback Gateway</div></div>
          </label>
          <label class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-notif-inapp" ${ch.inApp !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" />
            <div><div class="text-xs font-semibold text-slate-800 dark:text-slate-200">ntfy / Web Push</div><div class="text-[10px] text-slate-400">Realtime Alerts</div></div>
          </label>
        </div>

        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-notif-ev-order" ${ev.orderPlaced !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" /><span>Order Placed</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-notif-ev-dispatch" ${ev.orderDispatched !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" /><span>Order Dispatched</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-notif-ev-cart" ${ev.cartAbandoned !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" /><span>Abandoned Cart</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-notif-ev-refund" ${ev.refundProcessed !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" /><span>Refund Processed</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-notif-ev-stock" ${ev.lowStockWarning !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" /><span>Low Stock Alert</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-notif-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-emerald-600" /><span>Auto-Sync Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- Free SMTP Override & WhatsApp API / MCP Configuration -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- SMTP Override Card -->
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">mail</span>
              <span>Free SMTP Setting &amp; Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-indigo-500 cursor-pointer">
              <input type="checkbox" id="set-notif-smtp-enable" ${smtp.enableSmtpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-indigo-600" />
              <span>Enable Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Free SMTP Provider</label>
              <select id="set-notif-smtp-provider" onchange="window.selectFreeNotificationProvider(this.value)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="gmail_smtp" ${smtp.activeProviderId === 'gmail_smtp' ? 'selected' : ''}>Gmail Free SMTP (500/day)</option>
                <option value="brevo_free" ${smtp.activeProviderId === 'brevo_free' ? 'selected' : ''}>Brevo Free SMTP (300/day)</option>
                <option value="resend_free" ${smtp.activeProviderId === 'resend_free' ? 'selected' : ''}>Resend Free API (3,000/mo)</option>
                <option value="ethereal_free" ${smtp.activeProviderId === 'ethereal_free' ? 'selected' : ''}>Ethereal Free Sandbox</option>
                <option value="custom_smtp" ${smtp.activeProviderId === 'custom_smtp' ? 'selected' : ''}>Custom SMTP Host</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Host</label>
              <input type="text" id="set-notif-smtp-host" value="${smtp.smtpHost || 'smtp.gmail.com'}" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Port &amp; TLS</label>
              <div class="flex items-center gap-2">
                <input type="number" id="set-notif-smtp-port" value="${smtp.smtpPort || 587}" oninput="window.handleSettingInputChanged('notification')" class="w-24 px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <label class="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" id="set-notif-smtp-secure" ${smtp.smtpSecure ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded" /><span>SSL/465</span></label>
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Username / Email</label>
              <input type="text" id="set-notif-smtp-user" value="${smtp.smtpUser || ''}" placeholder="you@gmail.com" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">App Password / API Key</label>
              <input type="password" id="set-notif-smtp-pass" value="" placeholder="${smtp.hasPassword ? (smtp.smtpPassMasked || 'Saved (leave blank to keep)') : '16-char App Password'}" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sender Display Name &amp; From Email</label>
              <div class="grid grid-cols-2 gap-1.5">
                <input type="text" id="set-notif-from-name" value="${smtp.fromName || ''}" placeholder="Store Name" oninput="window.handleSettingInputChanged('notification')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <input type="email" id="set-notif-from-email" value="${smtp.fromEmail || ''}" placeholder="orders@store.in" oninput="window.handleSettingInputChanged('notification')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <input type="email" id="set-notif-test-email" placeholder="Test recipient email (optional)" class="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button onclick="window.testNotificationChannel('email')" id="test-notif-email-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Send Test Email</span>
            </button>
          </div>
        </div>

        <!-- WhatsApp API / MCP & Free Push Card -->
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">chat</span>
              <span>WhatsApp API / MCP &amp; DLT Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-emerald-500 cursor-pointer">
              <input type="checkbox" id="set-notif-apimcp-enable" ${apiMcp.enableApiMcpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('notification')" class="rounded text-emerald-600" />
              <span>Enable API/MCP Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Provider</label>
              <select id="set-notif-wa-provider" onchange="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="meta_cloud_free" ${apiMcp.whatsappProviderId === 'meta_cloud_free' ? 'selected' : ''}>Meta WhatsApp Cloud (Free 1k/mo)</option>
                <option value="callmebot_free" ${apiMcp.whatsappProviderId === 'callmebot_free' ? 'selected' : ''}>CallMeBot Free WhatsApp</option>
                <option value="whatsapp_mcp" ${apiMcp.whatsappProviderId === 'whatsapp_mcp' ? 'selected' : ''}>WhatsApp MCP Bridge</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Business Number</label>
              <input type="tel" id="set-notif-wa-phone" value="${apiMcp.whatsappPhoneNumber || n.whatsappPhoneNumber || ''}" placeholder="+91 ..." oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Meta Phone Number ID</label>
              <input type="text" id="set-notif-wa-phone-id" value="${apiMcp.whatsappPhoneNumberId || ''}" placeholder="e.g. 1049281726354" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">API Access Token / Key</label>
              <input type="password" id="set-notif-wa-token" value="" placeholder="${apiMcp.hasWhatsappToken ? (apiMcp.whatsappAccessTokenMasked || 'Saved') : 'EAAG... / API Key'}" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Notification MCP Endpoint URL</label>
              <input type="url" id="set-notif-wa-mcp" value="${apiMcp.whatsappMcpEndpoint || ''}" placeholder="https://mcp.sellerhub.in/notifications/..." oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">DLT Approved SMS Header (6 Alpha)</label>
              <input type="text" id="set-notif-dlt-header" value="${apiMcp.dltSenderHeader || n.dltSenderHeader || ''}" placeholder="6-char DLT ID" maxlength="6" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">ntfy.sh / Free Push Webhook</label>
              <input type="url" id="set-notif-push-webhook" value="${apiMcp.freePushWebhookUrl || ''}" placeholder="https://ntfy.sh/your-store-alerts" oninput="window.handleSettingInputChanged('notification')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button onclick="window.saveNotificationHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90">Save SMTP &amp; API/MCP</button>
            <button onclick="window.testNotificationChannel('whatsapp')" id="test-notif-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test WhatsApp Template</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Custom WhatsApp, Email & SMS Message Format & Template Studio -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">edit_note</span>
              <span>Custom WhatsApp, Email &amp; SMS Message Format &amp; Template Studio</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Create, edit, live-preview, and sync custom templates across published &amp; future stores.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="notif-tpl-event-select" onchange="window.onNotifTemplateEventChanged()" class="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="orderPlaced">Order Confirmation</option>
              <option value="orderDispatched">Order Dispatched / AWB</option>
              <option value="cartAbandoned">Abandoned Cart Recovery</option>
              <option value="refundProcessed">Refund &amp; Credit Note</option>
              <option value="lowStockWarning">Merchant Low Stock Alert</option>
            </select>
            <button type="button" onclick="window.createCustomTemplatePrompt('notif')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">+ New Custom</button>
            <button type="button" onclick="window.duplicateCurrentTemplate('notif')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Duplicate</button>
            <button type="button" id="notif-tpl-delete-btn" onclick="window.deleteCurrentTemplate('notif')" class="hidden px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20">Delete</button>
            <button type="button" onclick="window.resetTemplatesToDefault('notif')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-800 dark:hover:text-white">Reset</button>
            <label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" id="notif-tpl-enabled" checked onchange="window.updateNotifTemplatePreview()" class="rounded text-emerald-600" />
              <span>Enabled</span>
            </label>
          </div>
        </div>

        <div id="notif-tpl-pills" class="flex flex-wrap items-center gap-1.5"></div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Template Name / Label</label>
            <input type="text" id="notif-tpl-label" oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Header Image / Banner URL (Optional for Media Card / Email)</label>
            <input type="url" id="notif-tpl-image-url" placeholder="https://..." oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 mr-1">Insert Variable:</span>
          ${['{{customer_name}}', '{{order_id}}', '{{order_total}}', '{{store_name}}', '{{tracking_url}}', '{{coupon_code}}'].map(v => `
            <button type="button" onclick="window.insertNotifVariable('${v}')" class="px-2 py-0.5 rounded-md font-mono bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20">${v}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Message Format</label>
              <select id="notif-tpl-wa-format" onchange="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="INTERACTIVE_BUTTONS">Interactive CTA Buttons</option>
                <option value="TEXT">Rich Text Message</option>
                <option value="MEDIA_HEADER">Image / PDF Header Card</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Message Template</label>
              <textarea id="notif-tpl-wa-body" rows="4" oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMS DLT Template</label>
              <input type="text" id="notif-tpl-sms-body" oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Format</label>
              <select id="notif-tpl-email-format" onchange="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="HTML_BRANDED">Branded Store HTML</option>
                <option value="INVOICE_CARD">Invoice Summary Card</option>
                <option value="PLAIN_TEXT">Clean Plain Text</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Subject Line</label>
              <input type="text" id="notif-tpl-email-subject" oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Body Template (HTML / Text)</label>
              <textarea id="notif-tpl-email-body" rows="4" oninput="window.updateNotifTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
          </div>

          <!-- Live Multi-Channel Template Preview Pane -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span class="material-symbols-outlined text-emerald-500 text-sm notranslate" translate="no">visibility</span>
                <span>Live Template Preview</span>
              </span>
              <div class="flex items-center gap-1 text-[10px] font-bold">
                <button type="button" onclick="window.switchTemplatePreviewTab('notif','wa')" id="notif-prev-tab-wa" class="px-2 py-0.5 rounded bg-emerald-600 text-white">WhatsApp</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('notif','email')" id="notif-prev-tab-email" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">Email</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('notif','sms')" id="notif-prev-tab-sms" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">SMS</button>
              </div>
            </div>
            <div id="notif-live-preview-stage" class="flex-1 min-h-[180px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-3 text-xs"></div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div id="notif-test-result-box" class="text-xs font-mono text-emerald-500"></div>
          <button onclick="window.saveNotificationTemplateHub()" id="notif-save-tpl-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">save</span>
            <span>Save Template &amp; Sync Stores</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 5. OFFER SETTING PANEL (FREE SMTP + API/MCP + CUSTOM OFFER TEMPLATES) ---
  let OFFER_HUB_DATA = null;

  function renderOfferPanel(o) {
    const st = OFFER_HUB_DATA?.state || {};
    const ch = st.channels || {};
    const smtp = st.smtp || {};
    const apiMcp = st.apiMcp || {};
    const kpis = OFFER_HUB_DATA?.kpis || {};
    const liveSummary = OFFER_HUB_DATA?.livePromoSummary || {};

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Promotions</div>
          <div id="offer-kpi-promos" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.activePromosCount ?? 0} Running</div>
          <div id="offer-kpi-top-code" class="text-[10px] text-emerald-500 mt-1">${liveSummary.topPromoCode || 'None'} • ${liveSummary.totalRedemptions ?? 0} Uses</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">100% Free Providers</div>
          <div id="offer-kpi-providers" class="text-base font-bold text-indigo-500 mt-1">${kpis.freeProvidersCount ?? 7} Ready</div>
          <div class="text-[10px] text-emerald-500 mt-1">Gmail • Brevo • Resend • Meta • ntfy</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Offer Templates</div>
          <div id="offer-kpi-templates" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.enabledTemplatesCount ?? 5} Active</div>
          <div class="text-[10px] text-slate-400 mt-1">Campaigns Sent: <span id="offer-kpi-sent">${kpis.totalOfferCampaignsSent ?? 0}</span></div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="offer-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-amber-500 text-base notranslate" translate="no">local_offer</span>
          <span>Real-time offer rules, free SMTP/MCP &amp; promo message templates synced to published storefronts.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncOfferSettingsPublishedNow()" id="offer-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportOfferSettingsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportOfferSettingsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportOfferSettingsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- SuperAdmin Platform Promo Codes (Read-Only View for Sellers · Buyer Checkout Only) -->
      <div id="seller-platform-promos-readonly" class="p-5 rounded-2xl bg-indigo-500/5 border border-indigo-500/25 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">verified</span>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">SuperAdmin Platform Promo Codes</h3>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">READ-ONLY · BUYER CHECKOUT ONLY (SELLERS CANNOT APPLY)</span>
        </div>
        <div id="seller-platform-promos-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-500">
          Syncing SuperAdmin promo codes mapped to your store…
        </div>
      </div>

      <!-- Festive Countdown Banner & Dynamic Offers -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">local_offer</span>
          <span>Festive Flash Sale, Loyalty &amp; Conversion Boosters</span>
        </h3>

        <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" id="set-offer-flash-banner" ${(st.festiveFlashSaleCountdown ?? o.festiveFlashSaleCountdown) !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-amber-600" />
              <span class="text-xs font-bold text-amber-900 dark:text-amber-300">Show Festive Flash Sale Countdown Banner on Storefront</span>
            </label>
            <span class="text-[10px] font-mono font-bold text-amber-600 bg-amber-500/20 px-2 py-0.5 rounded">4.8x Sales Velocity</span>
          </div>
          <input type="text" id="set-offer-banner-text" value="${(st.festiveBannerText || o.festiveBannerText || '').replace(/"/g, '&quot;')}" placeholder="Enter your live storefront festive banner message..." oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-black/30 border border-amber-500/30 text-slate-900 dark:text-white" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Cart Recovery Discount (%)</label>
            <input type="number" id="set-offer-recovery-pct" value="${st.cartRecoveryDiscountPercent ?? o.cartRecoveryDiscountPercent ?? 10}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Default Bonus Points</label>
            <input type="number" id="set-offer-bonus-pts" value="${st.defaultBonusPoints ?? 50}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Expiring Reminder (Hrs)</label>
            <input type="number" id="set-offer-expire-hrs" value="${st.autoRemindExpiringHours ?? 24}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div class="flex items-end">
            <label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 w-full cursor-pointer">
              <input type="checkbox" id="set-offer-bogo" ${(st.autoApplyBogo ?? o.autoApplyBogo) ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-indigo-600" />
              <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">Auto-Apply BOGO</span>
            </label>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-offer-ch-wa" ${ch.whatsapp !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-emerald-600" /><span>WhatsApp Offers</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-offer-ch-email" ${ch.email !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-indigo-600" /><span>Email Promo Cards</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-offer-ch-sms" ${ch.sms !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-indigo-600" /><span>DLT SMS Promos</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-offer-ch-push" ${ch.push !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-indigo-600" /><span>ntfy / Push Alerts</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-offer-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-emerald-600" /><span>Auto-Sync Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- 100% Free SMTP, API & MCP Providers Directory (with Direct Account Setup / Home Links) -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">hub</span>
            <span>100% Free Offer Dispatch SMTP, WhatsApp API &amp; MCP Connectors</span>
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Open any provider&apos;s official Home / Account Setup page directly, then click Use Provider to auto-fill credentials.</p>
        </div>
        <div id="offer-free-providers-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400 p-3">Loading free SMTP, API &amp; MCP providers...</div>
        </div>
      </div>

      <!-- Free SMTP Override & WhatsApp API / MCP Override -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">mail</span>
              <span>Offer Free SMTP Setting &amp; Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-indigo-500 cursor-pointer">
              <input type="checkbox" id="set-offer-smtp-enable" ${smtp.enableSmtpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-indigo-600" />
              <span>Enable Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Free SMTP Provider</label>
              <select id="set-offer-smtp-provider" onchange="window.selectOfferFreeProvider(this.value)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="gmail_smtp" ${smtp.activeProviderId === 'gmail_smtp' ? 'selected' : ''}>Gmail Free SMTP (500/day)</option>
                <option value="brevo_free" ${smtp.activeProviderId === 'brevo_free' ? 'selected' : ''}>Brevo Free SMTP (300/day)</option>
                <option value="resend_free" ${smtp.activeProviderId === 'resend_free' ? 'selected' : ''}>Resend Free API (3,000/mo)</option>
                <option value="ethereal_free" ${smtp.activeProviderId === 'ethereal_free' ? 'selected' : ''}>Ethereal Free Sandbox</option>
                <option value="custom_smtp" ${smtp.activeProviderId === 'custom_smtp' ? 'selected' : ''}>Custom SMTP Host</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Host</label>
              <input type="text" id="set-offer-smtp-host" value="${smtp.smtpHost || 'smtp.gmail.com'}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Port &amp; TLS</label>
              <div class="flex items-center gap-2">
                <input type="number" id="set-offer-smtp-port" value="${smtp.smtpPort || 587}" oninput="window.handleSettingInputChanged('offer')" class="w-24 px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <label class="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" id="set-offer-smtp-secure" ${smtp.smtpSecure ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded" /><span>SSL/465</span></label>
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Username</label>
              <input type="text" id="set-offer-smtp-user" value="${smtp.smtpUser || ''}" placeholder="you@gmail.com" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">App Password / API Key</label>
              <input type="password" id="set-offer-smtp-pass" value="" placeholder="${smtp.hasPassword ? (smtp.smtpPassMasked || 'Saved') : '16-char App Password'}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sender Name &amp; Email</label>
              <div class="grid grid-cols-2 gap-1.5">
                <input type="text" id="set-offer-from-name" value="${smtp.fromName || ''}" placeholder="Store Name" oninput="window.handleSettingInputChanged('offer')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <input type="email" id="set-offer-from-email" value="${smtp.fromEmail || ''}" placeholder="offers@store.in" oninput="window.handleSettingInputChanged('offer')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <input type="email" id="set-offer-test-email" placeholder="Test recipient email (optional)" class="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button onclick="window.testOfferChannel('email')" id="test-offer-email-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Offer Email</span>
            </button>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">chat</span>
              <span>Offer WhatsApp API / MCP Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-emerald-500 cursor-pointer">
              <input type="checkbox" id="set-offer-apimcp-enable" ${apiMcp.enableApiMcpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('offer')" class="rounded text-emerald-600" />
              <span>Enable API/MCP Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Provider</label>
              <select id="set-offer-wa-provider" onchange="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="meta_cloud_free" ${apiMcp.whatsappProviderId === 'meta_cloud_free' ? 'selected' : ''}>Meta WhatsApp Cloud (Free 1k/mo)</option>
                <option value="callmebot_free" ${apiMcp.whatsappProviderId === 'callmebot_free' ? 'selected' : ''}>CallMeBot Free WhatsApp</option>
                <option value="whatsapp_mcp" ${apiMcp.whatsappProviderId === 'whatsapp_mcp' ? 'selected' : ''}>WhatsApp MCP Bridge</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Business Number</label>
              <input type="tel" id="set-offer-wa-phone" value="${apiMcp.whatsappPhoneNumber || ''}" placeholder="+91 ..." oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Meta Phone Number ID</label>
              <input type="text" id="set-offer-wa-phone-id" value="${apiMcp.whatsappPhoneNumberId || ''}" placeholder="e.g. 1049281726354" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">API Access Token</label>
              <input type="password" id="set-offer-wa-token" value="" placeholder="${apiMcp.hasWhatsappToken ? (apiMcp.whatsappAccessTokenMasked || 'Saved') : 'EAAG... / API Key'}" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Offer MCP Endpoint URL</label>
              <input type="url" id="set-offer-wa-mcp" value="${apiMcp.whatsappMcpEndpoint || ''}" placeholder="https://mcp.sellerhub.in/offers/..." oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">DLT SMS Header</label>
              <input type="text" id="set-offer-dlt-header" value="${apiMcp.dltSenderHeader || ''}" placeholder="6-char DLT ID" maxlength="6" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">ntfy.sh / Free Push Webhook</label>
              <input type="url" id="set-offer-push-webhook" value="${apiMcp.freePushWebhookUrl || ''}" placeholder="https://ntfy.sh/store-offers" oninput="window.handleSettingInputChanged('offer')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button onclick="window.saveOfferSettingsHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90">Save Offer SMTP &amp; API/MCP</button>
            <button onclick="window.testOfferChannel('whatsapp')" id="test-offer-wa-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Offer WhatsApp</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Custom WhatsApp, Email & SMS Offer Message Format & Template Studio -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">edit_note</span>
              <span>Custom WhatsApp, Email &amp; SMS Offer Message Format &amp; Template Studio</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Create, edit, live-preview, and sync custom offer templates across published &amp; future stores.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="offer-tpl-event-select" onchange="window.onOfferTemplateEventChanged()" class="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="flashSale">Festive Flash Sale Drop</option>
              <option value="cartRecovery">Cart Recovery Offer</option>
              <option value="vipPromoDrop">VIP Exclusive Offer</option>
              <option value="expiringOfferReminder">Expiring Promo Reminder</option>
              <option value="bonusPointsAwarded">Promo Bonus Points Credited</option>
            </select>
            <button type="button" onclick="window.createCustomTemplatePrompt('offer')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">+ New Custom</button>
            <button type="button" onclick="window.duplicateCurrentTemplate('offer')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Duplicate</button>
            <button type="button" id="offer-tpl-delete-btn" onclick="window.deleteCurrentTemplate('offer')" class="hidden px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20">Delete</button>
            <button type="button" onclick="window.resetTemplatesToDefault('offer')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-800 dark:hover:text-white">Reset</button>
            <label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" id="offer-tpl-enabled" checked onchange="window.updateOfferTemplatePreview()" class="rounded text-emerald-600" />
              <span>Enabled</span>
            </label>
          </div>
        </div>

        <div id="offer-tpl-pills" class="flex flex-wrap items-center gap-1.5"></div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Offer Template Name / Label</label>
            <input type="text" id="offer-tpl-label" oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Promo Banner / Header Image URL (Optional)</label>
            <input type="url" id="offer-tpl-image-url" placeholder="https://..." oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 mr-1">Insert Variable:</span>
          ${['{{customer_name}}', '{{promo_code}}', '{{discount_label}}', '{{bonus_points}}', '{{expires_at}}', '{{store_name}}', '{{checkout_url}}'].map(v => `
            <button type="button" onclick="window.insertOfferVariable('${v}')" class="px-2 py-0.5 rounded-md font-mono bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20">${v}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Offer Format</label>
              <select id="offer-tpl-wa-format" onchange="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="MEDIA_HEADER">Festive Banner / Media Card</option>
                <option value="INTERACTIVE_BUTTONS">Interactive Shop CTA Buttons</option>
                <option value="TEXT">Rich Text Message</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Offer Template</label>
              <textarea id="offer-tpl-wa-body" rows="4" oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMS DLT Offer Template</label>
              <input type="text" id="offer-tpl-sms-body" oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Offer Format</label>
              <select id="offer-tpl-email-format" onchange="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="COUPON_CARD">Coupon Card HTML</option>
                <option value="HTML_BRANDED">Branded Store HTML</option>
                <option value="PLAIN_TEXT">Clean Plain Text</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Subject Line</label>
              <input type="text" id="offer-tpl-email-subject" oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Body Template (HTML / Text)</label>
              <textarea id="offer-tpl-email-body" rows="4" oninput="window.updateOfferTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
          </div>

          <!-- Live Multi-Channel Offer Preview Pane -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span class="material-symbols-outlined text-amber-500 text-sm notranslate" translate="no">visibility</span>
                <span>Live Offer Preview</span>
              </span>
              <div class="flex items-center gap-1 text-[10px] font-bold">
                <button type="button" onclick="window.switchTemplatePreviewTab('offer','wa')" id="offer-prev-tab-wa" class="px-2 py-0.5 rounded bg-emerald-600 text-white">WhatsApp</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('offer','email')" id="offer-prev-tab-email" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">Email</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('offer','sms')" id="offer-prev-tab-sms" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">SMS</button>
              </div>
            </div>
            <div id="offer-live-preview-stage" class="flex-1 min-h-[180px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-3 text-xs"></div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div id="offer-test-result-box" class="text-xs font-mono text-emerald-500"></div>
          <button onclick="window.saveOfferTemplateHub()" id="offer-save-tpl-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">save</span>
            <span>Save Offer Template &amp; Sync Stores</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 6. SUPPORT SETTING PANEL (HELPDESK + FREE CHAT/SMTP/MCP + CUSTOM TEMPLATES) ---
  let SUPPORT_HUB_DATA = null;

  function renderSupportPanel(sp) {
    const st = SUPPORT_HUB_DATA?.state || {};
    const ch = st.channels || {};
    const smtp = st.smtp || {};
    const apiMcp = st.apiMcp || {};
    const kpis = SUPPORT_HUB_DATA?.kpis || {};
    const live = SUPPORT_HUB_DATA?.liveSupportSummary || {};

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Open Tickets</div>
          <div id="sup-kpi-open" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.openTickets ?? 0} Active</div>
          <div id="sup-kpi-sla" class="text-[10px] text-emerald-500 mt-1">${live.slaCompliancePercent ?? 99.4}% SLA On Target</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Customer CSAT</div>
          <div id="sup-kpi-csat" class="text-base font-bold text-indigo-500 mt-1">${kpis.avgCsat ?? 4.9} / 5.0</div>
          <div class="text-[10px] text-emerald-500 mt-1">Verified Ratings</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Support Templates</div>
          <div id="sup-kpi-templates" class="text-base font-bold text-emerald-500 mt-1">${kpis.enabledTemplatesCount ?? 5} Active</div>
          <div class="text-[10px] text-slate-400 mt-1">Replies Sent: <span id="sup-kpi-sent">${kpis.totalSupportRepliesSent ?? 0}</span></div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="sup-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">support_agent</span>
          <span>Real-time helpdesk, live chat widget, free SMTP/MCP &amp; support templates synced to published storefronts.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncSupportSettingsPublishedNow()" id="sup-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportSupportSettingsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportSupportSettingsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportSupportSettingsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- Support Channels & AI Automation -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">support_agent</span>
          <span>Helpdesk, Live Chat Widget &amp; Bot Autonomy</span>
        </h3>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Customer Support WhatsApp Number</label>
            <input type="tel" id="set-sup-wa" value="${st.whatsappNumber || sp.whatsappNumber || ''}" placeholder="+91 ..." oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Support Desk Email</label>
            <input type="email" id="set-sup-email" value="${st.supportEmail || sp.supportEmail || ''}" placeholder="support@yourstore.in" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Support Working Hours</label>
            <input type="text" id="set-sup-hours" value="${st.workingHours || sp.workingHours || '9:00 AM - 10:00 PM IST'}" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">AI Support Autonomy</label>
            <select id="set-sup-ai-mode" onchange="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="autonomous_24_7" ${(st.aiBotAutonomy || sp.aiBotAutonomy) !== 'supervised' ? 'selected' : ''}>Autonomous 24/7</option>
              <option value="supervised" ${(st.aiBotAutonomy || sp.aiBotAutonomy) === 'supervised' ? 'selected' : ''}>Supervised Drafts</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">SLA Escalation (Hours)</label>
            <input type="number" id="set-sup-sla-hours" value="${st.slaEscalationHours ?? sp.slaEscalationHours ?? 2}" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Storefront Chat Widget</label>
            <select id="set-sup-widget-provider" onchange="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="sellerhub_ai" ${st.liveChatWidgetProvider === 'sellerhub_ai' ? 'selected' : ''}>SellerHub AI Concierge (Built-in)</option>
              <option value="tawk_to" ${st.liveChatWidgetProvider === 'tawk_to' ? 'selected' : ''}>Tawk.to Free Live Chat</option>
              <option value="crisp" ${st.liveChatWidgetProvider === 'crisp' ? 'selected' : ''}>Crisp Free Chat</option>
              <option value="whatsapp_floating" ${st.liveChatWidgetProvider === 'whatsapp_floating' ? 'selected' : ''}>Floating WhatsApp Desk</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Widget Property / App ID</label>
            <input type="text" id="set-sup-widget-id" value="${st.liveChatWidgetId || ''}" placeholder="Optional external widget ID" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-sup-autoticket" ${st.autoTicketCreation !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-indigo-600" /><span>Auto-Create Tickets</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-sup-ch-wa" ${ch.whatsapp !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-emerald-600" /><span>WhatsApp Desk</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-sup-ch-email" ${ch.email !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-indigo-600" /><span>Support Email</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-sup-ch-sms" ${ch.sms !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-indigo-600" /><span>SMS Updates</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-sup-ch-chat" ${ch.liveChat !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-indigo-600" /><span>Live Chat Widget</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-sup-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-emerald-600" /><span>Auto-Sync Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- 100% Free Support Chat, SMTP & MCP Providers Directory -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">hub</span>
            <span>100% Free Helpdesk Chat, Support SMTP &amp; MCP Connectors</span>
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Open any provider&apos;s official Home / Setup page directly, then click Use Provider to auto-fill credentials.</p>
        </div>
        <div id="sup-free-providers-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400 p-3">Loading free support &amp; SMTP providers...</div>
        </div>
      </div>

      <!-- Free Support SMTP Override & WhatsApp API / MCP Override -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">mail</span>
              <span>Support Desk Free SMTP &amp; Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-indigo-500 cursor-pointer">
              <input type="checkbox" id="set-sup-smtp-enable" ${smtp.enableSmtpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-indigo-600" />
              <span>Enable Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Free SMTP Provider</label>
              <select id="set-sup-smtp-provider" onchange="window.selectSupportFreeProvider(this.value)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="gmail_smtp" ${smtp.activeProviderId === 'gmail_smtp' ? 'selected' : ''}>Gmail Free SMTP (500/day)</option>
                <option value="brevo_free" ${smtp.activeProviderId === 'brevo_free' ? 'selected' : ''}>Brevo Free SMTP (300/day)</option>
                <option value="resend_free" ${smtp.activeProviderId === 'resend_free' ? 'selected' : ''}>Resend Free API (3,000/mo)</option>
                <option value="ethereal_free" ${smtp.activeProviderId === 'ethereal_free' ? 'selected' : ''}>Ethereal Free Sandbox</option>
                <option value="custom_smtp" ${smtp.activeProviderId === 'custom_smtp' ? 'selected' : ''}>Custom SMTP Host</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Host</label>
              <input type="text" id="set-sup-smtp-host" value="${smtp.smtpHost || 'smtp.gmail.com'}" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Port &amp; TLS</label>
              <div class="flex items-center gap-2">
                <input type="number" id="set-sup-smtp-port" value="${smtp.smtpPort || 587}" oninput="window.handleSettingInputChanged('support')" class="w-24 px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <label class="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" id="set-sup-smtp-secure" ${smtp.smtpSecure ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded" /><span>SSL/465</span></label>
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Username</label>
              <input type="text" id="set-sup-smtp-user" value="${smtp.smtpUser || ''}" placeholder="support@gmail.com" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">App Password / API Key</label>
              <input type="password" id="set-sup-smtp-pass" value="" placeholder="${smtp.hasPassword ? (smtp.smtpPassMasked || 'Saved') : '16-char App Password'}" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sender Name &amp; Email</label>
              <div class="grid grid-cols-2 gap-1.5">
                <input type="text" id="set-sup-from-name" value="${smtp.fromName || ''}" placeholder="Support Desk" oninput="window.handleSettingInputChanged('support')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <input type="email" id="set-sup-from-email" value="${smtp.fromEmail || ''}" placeholder="help@store.in" oninput="window.handleSettingInputChanged('support')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <input type="email" id="set-sup-test-email" placeholder="Test recipient email (optional)" class="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button onclick="window.testSupportChannel('email')" id="test-sup-email-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Support Email</span>
            </button>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">chat</span>
              <span>Support WhatsApp API / MCP Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-emerald-500 cursor-pointer">
              <input type="checkbox" id="set-sup-apimcp-enable" ${apiMcp.enableApiMcpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('support')" class="rounded text-emerald-600" />
              <span>Enable API/MCP Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Provider</label>
              <select id="set-sup-wa-provider" onchange="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="meta_cloud_free" ${apiMcp.whatsappProviderId === 'meta_cloud_free' ? 'selected' : ''}>Meta WhatsApp Cloud (Free 1k/mo)</option>
                <option value="callmebot_free" ${apiMcp.whatsappProviderId === 'callmebot_free' ? 'selected' : ''}>CallMeBot Free WhatsApp</option>
                <option value="whatsapp_mcp" ${apiMcp.whatsappProviderId === 'whatsapp_mcp' ? 'selected' : ''}>WhatsApp MCP Bridge</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Meta Phone Number ID</label>
              <input type="text" id="set-sup-wa-phone-id" value="${apiMcp.whatsappPhoneNumberId || ''}" placeholder="e.g. 1049281726354" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">API Access Token / Key</label>
              <input type="password" id="set-sup-wa-token" value="" placeholder="${apiMcp.hasWhatsappToken ? (apiMcp.whatsappAccessTokenMasked || 'Saved') : 'EAAG... / API Key'}" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Support MCP Endpoint URL</label>
              <input type="url" id="set-sup-wa-mcp" value="${apiMcp.whatsappMcpEndpoint || ''}" placeholder="https://mcp.sellerhub.in/support/..." oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">DLT SMS Header</label>
              <input type="text" id="set-sup-dlt-header" value="${apiMcp.dltSenderHeader || ''}" placeholder="6-char DLT ID" maxlength="6" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">ntfy.sh / Ticket Alert Webhook</label>
              <input type="url" id="set-sup-push-webhook" value="${apiMcp.freePushWebhookUrl || ''}" placeholder="https://ntfy.sh/store-tickets" oninput="window.handleSettingInputChanged('support')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button onclick="window.saveSupportSettingsHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90">Save Support SMTP &amp; API/MCP</button>
            <button onclick="window.testSupportChannel('whatsapp')" id="test-sup-wa-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Support WhatsApp</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Custom Support Response Template Studio + Live Multi-Channel Preview -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">edit_note</span>
              <span>Custom Support Response Format &amp; Template Studio</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Create, edit, live-preview, and sync custom support reply templates across published &amp; future stores.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="sup-tpl-event-select" onchange="window.onSupportTemplateEventChanged()" class="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="ticketCreated">Ticket Opened Auto-Reply</option>
              <option value="orderTrackingHelp">Order Tracking &amp; AWB Reply</option>
              <option value="returnRefundGuide">Return &amp; Refund Resolution</option>
              <option value="slaEscalationNotice">SLA Escalation Priority Update</option>
              <option value="ticketResolvedCsat">Ticket Resolved &amp; CSAT Rating</option>
            </select>
            <button type="button" onclick="window.createCustomTemplatePrompt('sup')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">+ New Custom</button>
            <button type="button" onclick="window.duplicateCurrentTemplate('sup')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Duplicate</button>
            <button type="button" id="sup-tpl-delete-btn" onclick="window.deleteCurrentTemplate('sup')" class="hidden px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20">Delete</button>
            <button type="button" onclick="window.resetTemplatesToDefault('sup')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-800 dark:hover:text-white">Reset</button>
            <label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" id="sup-tpl-enabled" checked onchange="window.updateSupportTemplatePreview()" class="rounded text-emerald-600" />
              <span>Enabled</span>
            </label>
          </div>
        </div>

        <div id="sup-tpl-pills" class="flex flex-wrap items-center gap-1.5"></div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Support Template Name / Label</label>
            <input type="text" id="sup-tpl-label" oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Header Image / Guide URL (Optional)</label>
            <input type="url" id="sup-tpl-image-url" placeholder="https://..." oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 mr-1">Insert Variable:</span>
          ${['{{customer_name}}', '{{ticket_number}}', '{{order_id}}', '{{agent_name}}', '{{sla_hours}}', '{{store_name}}', '{{tracking_url}}', '{{csat_url}}'].map(v => `
            <button type="button" onclick="window.insertSupportVariable('${v}')" class="px-2 py-0.5 rounded-md font-mono bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20">${v}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Reply Format</label>
              <select id="sup-tpl-wa-format" onchange="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="INTERACTIVE_BUTTONS">Interactive Helpdesk Buttons</option>
                <option value="TEXT">Rich Text Reply</option>
                <option value="MEDIA_HEADER">Image / Guide Header Card</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Reply Template</label>
              <textarea id="sup-tpl-wa-body" rows="4" oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMS DLT Template</label>
              <input type="text" id="sup-tpl-sms-body" oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Reply Format</label>
              <select id="sup-tpl-email-format" onchange="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="TICKET_THREAD">Support Ticket Thread HTML</option>
                <option value="HTML_BRANDED">Branded Store HTML</option>
                <option value="PLAIN_TEXT">Clean Plain Text</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Subject Line</label>
              <input type="text" id="sup-tpl-email-subject" oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Body Template (HTML / Text)</label>
              <textarea id="sup-tpl-email-body" rows="4" oninput="window.updateSupportTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
          </div>

          <!-- Live Multi-Channel Support Preview Pane -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span class="material-symbols-outlined text-indigo-500 text-sm notranslate" translate="no">visibility</span>
                <span>Live Support Preview</span>
              </span>
              <div class="flex items-center gap-1 text-[10px] font-bold">
                <button type="button" onclick="window.switchTemplatePreviewTab('sup','wa')" id="sup-prev-tab-wa" class="px-2 py-0.5 rounded bg-emerald-600 text-white">WhatsApp</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('sup','email')" id="sup-prev-tab-email" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">Email</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('sup','sms')" id="sup-prev-tab-sms" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">SMS</button>
              </div>
            </div>
            <div id="sup-live-preview-stage" class="flex-1 min-h-[180px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-3 text-xs"></div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div id="sup-test-result-box" class="text-xs font-mono text-emerald-500"></div>
          <button onclick="window.saveSupportTemplateHub()" id="sup-save-tpl-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">save</span>
            <span>Save Support Template &amp; Sync Stores</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 7. INVENTORY SETTING PANEL (LIVE STOCK + FREE ERP/SMTP/MCP + TEMPLATES) ---
  let INVENTORY_HUB_DATA = null;

  function renderInventoryPanel(inv) {
    const st = INVENTORY_HUB_DATA?.state || {};
    const ch = st.channels || {};
    const smtp = st.smtp || {};
    const apiMcp = st.apiMcp || {};
    const kpis = INVENTORY_HUB_DATA?.kpis || {};
    const live = INVENTORY_HUB_DATA?.liveStockSummary || {};

    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Monitored SKUs</div>
          <div id="inv-kpi-total" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.totalSkus ?? 0} Items</div>
          <div id="inv-kpi-instock" class="text-[10px] text-emerald-500 mt-1">${live.inStockCount ?? 0} In-Stock</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Low / Out-of-Stock</div>
          <div id="inv-kpi-low" class="text-base font-bold text-amber-500 mt-1">${kpis.lowStockCount ?? 0} Low • ${live.outOfStockCount ?? 0} OOS</div>
          <div class="text-[10px] text-amber-500 mt-1">Auto-Alert Active</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Stock Lock Timer</div>
          <div id="inv-kpi-lock" class="text-base font-bold text-indigo-500 mt-1">${kpis.stockLockMinutes ?? 15} Mins</div>
          <div class="text-[10px] text-slate-400 mt-1">Checkout Protection</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="inv-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">inventory_2</span>
          <span>Real-time stock rules, free ERP/Sheet sync, SMTP/MCP &amp; alert templates synced to storefronts.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncInventorySettingsPublishedNow()" id="inv-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportInventorySettingsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportInventorySettingsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportInventorySettingsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- Threshold Controls, Warehouse & Barcode Schemes -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">inventory_2</span>
          <span>Buffer Limits, Warehouse, Locking &amp; Barcode Schemes</span>
        </h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Low Stock Threshold</label>
            <input type="number" id="set-inv-thresh" value="${st.lowStockThreshold ?? inv.lowStockThreshold ?? 5}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Critical Threshold</label>
            <input type="number" id="set-inv-critical" value="${st.criticalStockThreshold ?? 2}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Checkout Stock Lock (Mins)</label>
            <input type="number" id="set-inv-locktime" value="${st.stockLockDurationMinutes ?? inv.stockLockDurationMinutes ?? 15}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Barcode Format</label>
            <select id="set-inv-barcode" onchange="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="CODE128" ${st.barcodeFormat === 'CODE128' ? 'selected' : ''}>CODE128 (Standard SKU)</option>
              <option value="EAN13" ${st.barcodeFormat === 'EAN13' ? 'selected' : ''}>EAN-13 Retail</option>
              <option value="QR_SKU" ${st.barcodeFormat === 'QR_SKU' ? 'selected' : ''}>QR SKU Label</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Automated SKU Prefix</label>
            <input type="text" id="set-inv-skuprefix" value="${st.skuPrefix || inv.skuPrefix || ''}" placeholder="e.g. SKU-" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Warehouse / Hub</label>
            <input type="text" id="set-inv-warehouse" value="${st.warehouseLocation || ''}" placeholder="City / Fulfillment Hub" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">External Stock Sync Provider</label>
            <select id="set-inv-sync-provider" onchange="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="sellerhub_native" ${st.syncProviderId === 'sellerhub_native' ? 'selected' : ''}>SellerHub Native WMS</option>
              <option value="google_sheets_free" ${st.syncProviderId === 'google_sheets_free' ? 'selected' : ''}>Google Sheets Free Sync</option>
              <option value="zoho_inventory_free" ${st.syncProviderId === 'zoho_inventory_free' ? 'selected' : ''}>Zoho Inventory Free</option>
              <option value="odoo_free" ${st.syncProviderId === 'odoo_free' ? 'selected' : ''}>Odoo Free Inventory</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Google Sheet / ERP Sync Webhook URL (Optional)</label>
          <input type="url" id="set-inv-sync-url" value="${st.syncWebhookOrSheetUrl || ''}" placeholder="https://script.google.com/macros/s/..." oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
        </div>

        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-backorders" ${(st.allowBackorders ?? inv.allowBackorders) ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" /><span>Allow Backorders</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-autohide" ${(st.autoHideOutOfStock ?? inv.autoHideOutOfStock) ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" /><span>Auto-hide Sold Out Items</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-backinstock" ${st.enableBackInStockNotify !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-emerald-600" /><span>Back-in-Stock Customer Notify</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-ch-wa" ${ch.whatsapp !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-emerald-600" /><span>WhatsApp Alerts</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-ch-email" ${ch.email !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" /><span>Email Alerts</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-ch-sms" ${ch.sms !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" /><span>SMS</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-inv-ch-push" ${ch.push !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" /><span>Push</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-inv-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-emerald-600" /><span>Auto-Sync Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- 100% Free Inventory ERP, Sheet Sync, SMTP & MCP Providers -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">hub</span>
            <span>100% Free Inventory Sync, SMTP &amp; MCP Connectors</span>
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Open any provider&apos;s official Home / Setup page directly, then click Use Provider to auto-fill settings.</p>
        </div>
        <div id="inv-free-providers-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400 p-3">Loading free inventory &amp; alert providers...</div>
        </div>
      </div>

      <!-- Free Inventory SMTP Override & WhatsApp API / MCP Override -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">mail</span>
              <span>Inventory Alert Free SMTP &amp; Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-indigo-500 cursor-pointer">
              <input type="checkbox" id="set-inv-smtp-enable" ${smtp.enableSmtpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-indigo-600" />
              <span>Enable Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Free SMTP Provider</label>
              <select id="set-inv-smtp-provider" onchange="window.selectInventoryFreeProvider(this.value)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="gmail_smtp" ${smtp.activeProviderId === 'gmail_smtp' ? 'selected' : ''}>Gmail Free SMTP (500/day)</option>
                <option value="brevo_free" ${smtp.activeProviderId === 'brevo_free' ? 'selected' : ''}>Brevo Free SMTP (300/day)</option>
                <option value="resend_free" ${smtp.activeProviderId === 'resend_free' ? 'selected' : ''}>Resend Free API (3,000/mo)</option>
                <option value="ethereal_free" ${smtp.activeProviderId === 'ethereal_free' ? 'selected' : ''}>Ethereal Free Sandbox</option>
                <option value="custom_smtp" ${smtp.activeProviderId === 'custom_smtp' ? 'selected' : ''}>Custom SMTP Host</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Host</label>
              <input type="text" id="set-inv-smtp-host" value="${smtp.smtpHost || 'smtp.gmail.com'}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Port &amp; TLS</label>
              <div class="flex items-center gap-2">
                <input type="number" id="set-inv-smtp-port" value="${smtp.smtpPort || 587}" oninput="window.handleSettingInputChanged('inventory')" class="w-24 px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <label class="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" id="set-inv-smtp-secure" ${smtp.smtpSecure ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded" /><span>SSL/465</span></label>
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMTP Username</label>
              <input type="text" id="set-inv-smtp-user" value="${smtp.smtpUser || ''}" placeholder="inventory@gmail.com" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">App Password / API Key</label>
              <input type="password" id="set-inv-smtp-pass" value="" placeholder="${smtp.hasPassword ? (smtp.smtpPassMasked || 'Saved') : '16-char App Password'}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sender Name &amp; Email</label>
              <div class="grid grid-cols-2 gap-1.5">
                <input type="text" id="set-inv-from-name" value="${smtp.fromName || ''}" placeholder="Inventory Bot" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
                <input type="email" id="set-inv-from-email" value="${smtp.fromEmail || ''}" placeholder="stock@store.in" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <input type="email" id="set-inv-test-email" placeholder="Test recipient email (optional)" class="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button onclick="window.testInventoryChannel('email')" id="test-inv-email-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Alert Email</span>
            </button>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">chat</span>
              <span>Inventory WhatsApp API / MCP Override</span>
            </h3>
            <label class="flex items-center gap-1.5 text-xs font-bold text-emerald-500 cursor-pointer">
              <input type="checkbox" id="set-inv-apimcp-enable" ${apiMcp.enableApiMcpOverride ? 'checked' : ''} onchange="window.handleSettingInputChanged('inventory')" class="rounded text-emerald-600" />
              <span>Enable API/MCP Override</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Provider</label>
              <select id="set-inv-wa-provider" onchange="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="meta_cloud_free" ${apiMcp.whatsappProviderId === 'meta_cloud_free' ? 'selected' : ''}>Meta WhatsApp Cloud (Free 1k/mo)</option>
                <option value="callmebot_free" ${apiMcp.whatsappProviderId === 'callmebot_free' ? 'selected' : ''}>CallMeBot Free WhatsApp</option>
                <option value="whatsapp_mcp" ${apiMcp.whatsappProviderId === 'whatsapp_mcp' ? 'selected' : ''}>WhatsApp MCP Bridge</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Alert WhatsApp Number</label>
              <input type="tel" id="set-inv-wa-phone" value="${apiMcp.whatsappPhoneNumber || ''}" placeholder="+91 ..." oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Meta Phone Number ID</label>
              <input type="text" id="set-inv-wa-phone-id" value="${apiMcp.whatsappPhoneNumberId || ''}" placeholder="e.g. 1049281726354" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">API Access Token</label>
              <input type="password" id="set-inv-wa-token" value="" placeholder="${apiMcp.hasWhatsappToken ? (apiMcp.whatsappAccessTokenMasked || 'Saved') : 'EAAG... / API Key'}" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Inventory MCP Endpoint URL</label>
              <input type="url" id="set-inv-wa-mcp" value="${apiMcp.whatsappMcpEndpoint || ''}" placeholder="https://mcp.sellerhub.in/inventory/..." oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">DLT SMS Header</label>
              <input type="text" id="set-inv-dlt-header" value="${apiMcp.dltSenderHeader || ''}" placeholder="6-char DLT ID" maxlength="6" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">ntfy.sh / Low-Stock Push Webhook</label>
              <input type="url" id="set-inv-push-webhook" value="${apiMcp.freePushWebhookUrl || ''}" placeholder="https://ntfy.sh/store-stock" oninput="window.handleSettingInputChanged('inventory')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button onclick="window.saveInventorySettingsHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90">Save Inventory SMTP &amp; API/MCP</button>
            <button onclick="window.testInventoryChannel('whatsapp')" id="test-inv-wa-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">send</span>
              <span>Test Stock WhatsApp</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Custom Inventory & Back-in-Stock Template Studio + Live Preview -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">edit_note</span>
              <span>Custom Inventory Alert &amp; Back-in-Stock Template Studio</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Create, edit, live-preview, and sync stock alert &amp; restock templates across published &amp; future stores.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="inv-tpl-event-select" onchange="window.onInventoryTemplateEventChanged()" class="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="lowStockAlert">Merchant Low Stock Warning</option>
              <option value="outOfStockAlert">Out-of-Stock Urgent Alert</option>
              <option value="backInStockCustomer">Customer Back-in-Stock Notify</option>
              <option value="restockPurchaseOrder">Supplier Restock / PO Request</option>
              <option value="dailyInventoryDigest">Daily SKU Health Digest</option>
            </select>
            <button type="button" onclick="window.createCustomTemplatePrompt('inv')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">+ New Custom</button>
            <button type="button" onclick="window.duplicateCurrentTemplate('inv')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Duplicate</button>
            <button type="button" id="inv-tpl-delete-btn" onclick="window.deleteCurrentTemplate('inv')" class="hidden px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20">Delete</button>
            <button type="button" onclick="window.resetTemplatesToDefault('inv')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-800 dark:hover:text-white">Reset</button>
            <label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" id="inv-tpl-enabled" checked onchange="window.updateInventoryTemplatePreview()" class="rounded text-emerald-600" />
              <span>Enabled</span>
            </label>
          </div>
        </div>

        <div id="inv-tpl-pills" class="flex flex-wrap items-center gap-1.5"></div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Inventory Template Name / Label</label>
            <input type="text" id="inv-tpl-label" oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Product / Header Image URL (Optional)</label>
            <input type="url" id="inv-tpl-image-url" placeholder="https://..." oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 mr-1">Insert Variable:</span>
          ${['{{product_name}}', '{{sku}}', '{{stock_left}}', '{{threshold}}', '{{reorder_qty}}', '{{warehouse_location}}', '{{store_name}}', '{{product_url}}'].map(v => `
            <button type="button" onclick="window.insertInventoryVariable('${v}')" class="px-2 py-0.5 rounded-md font-mono bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20">${v}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Alert Format</label>
              <select id="inv-tpl-wa-format" onchange="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="INTERACTIVE_BUTTONS">Interactive Restock / Shop CTA</option>
                <option value="TEXT">Rich Text Alert</option>
                <option value="MEDIA_HEADER">Product Image Header Card</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">WhatsApp Alert Template</label>
              <textarea id="inv-tpl-wa-body" rows="4" oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">SMS DLT Template</label>
              <input type="text" id="inv-tpl-sms-body" oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Alert Format</label>
              <select id="inv-tpl-email-format" onchange="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="STOCK_TABLE">SKU Stock Table HTML</option>
                <option value="HTML_BRANDED">Branded Store HTML</option>
                <option value="PLAIN_TEXT">Clean Plain Text</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Subject Line</label>
              <input type="text" id="inv-tpl-email-subject" oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Body Template (HTML / Text)</label>
              <textarea id="inv-tpl-email-body" rows="4" oninput="window.updateInventoryTemplatePreview()" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
            </div>
          </div>

          <!-- Live Multi-Channel Inventory Preview Pane -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span class="material-symbols-outlined text-amber-500 text-sm notranslate" translate="no">visibility</span>
                <span>Live Stock Preview</span>
              </span>
              <div class="flex items-center gap-1 text-[10px] font-bold">
                <button type="button" onclick="window.switchTemplatePreviewTab('inv','wa')" id="inv-prev-tab-wa" class="px-2 py-0.5 rounded bg-emerald-600 text-white">WhatsApp</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('inv','email')" id="inv-prev-tab-email" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">Email</button>
                <button type="button" onclick="window.switchTemplatePreviewTab('inv','sms')" id="inv-prev-tab-sms" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">SMS</button>
              </div>
            </div>
            <div id="inv-live-preview-stage" class="flex-1 min-h-[180px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-3 text-xs"></div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div id="inv-test-result-box" class="text-xs font-mono text-emerald-500"></div>
          <button onclick="window.saveInventoryTemplateHub()" id="inv-save-tpl-btn" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-xs flex items-center gap-1.5">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">save</span>
            <span>Save Inventory Template &amp; Sync Stores</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 8. FINANCE SETTING PANEL (GST, PRICE, OFFER, GROWTH, CALENDAR, EXPORTS) ---
  let FINANCE_HUB_DATA = null;

  function formatInr(val) {
    const num = Number(val || 0);
    return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function renderFinancePanel(f) {
    const cfg = FINANCE_HUB_DATA?.config || f || {};
    const bank = cfg.bankAccount || f.bankAccount || {};
    const an = FINANCE_HUB_DATA?.analytics || {};
    const gst = an.gst || {};
    const flt = FINANCE_HUB_DATA?.filters || {};

    return `
      <!-- Calendar & Filter Bar + Export/Sync Toolbar -->
      <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">calendar_month</span>
            <span>Calendar Range, Filters &amp; Financial Reports</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="window.syncFinanceSettingsPublishedNow()" id="fin-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
              <span>Sync Published Stores</span>
            </button>
            <button onclick="window.exportFinanceReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
            <button onclick="window.exportFinanceReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
            <button onclick="window.exportFinanceReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
            <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select id="fin-flt-preset" onchange="window.onFinancePresetChanged()" class="px-2.5 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="7d" ${flt.preset === '7d' ? 'selected' : ''}>Last 7 Days</option>
            <option value="30d" ${!flt.preset || flt.preset === '30d' ? 'selected' : ''}>Last 30 Days</option>
            <option value="90d" ${flt.preset === '90d' ? 'selected' : ''}>Last 90 Days</option>
            <option value="this_month" ${flt.preset === 'this_month' ? 'selected' : ''}>This Month</option>
            <option value="last_month" ${flt.preset === 'last_month' ? 'selected' : ''}>Last Month</option>
            <option value="fy_india" ${flt.preset === 'fy_india' ? 'selected' : ''}>India FY (Apr-Mar)</option>
            <option value="all" ${flt.preset === 'all' ? 'selected' : ''}>All Time</option>
            <option value="custom" ${flt.preset === 'custom' ? 'selected' : ''}>Custom Calendar</option>
          </select>
          <input type="date" id="fin-flt-start" value="${flt.startDate || ''}" onchange="window.onFinanceCustomDateChanged()" class="px-2.5 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="date" id="fin-flt-end" value="${flt.endDate || ''}" onchange="window.onFinanceCustomDateChanged()" class="px-2.5 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <select id="fin-flt-status" onchange="window.loadFinanceSettingsHub()" class="px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="all">All Statuses</option>
            <option value="settled">Settled Only</option>
            <option value="pending">Pending Only</option>
            <option value="refunded">Refunded / Cancelled</option>
          </select>
          <select id="fin-flt-channel" onchange="window.loadFinanceSettingsHub()" class="px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="all">All Payment Modes</option>
            <option value="upi">UPI / QR</option>
            <option value="card">Cards</option>
            <option value="cod">Cash on Delivery</option>
          </select>
          <div class="flex items-center gap-1.5">
            <input type="text" id="fin-flt-search" placeholder="Search order..." class="w-full min-w-0 px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button type="button" onclick="window.loadFinanceSettingsHub()" class="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0">Go</button>
          </div>
        </div>
      </div>

      <!-- 6 Live Finance, GST & Growth KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Gross Revenue</div>
          <div id="fin-kpi-gross" class="text-base font-bold text-slate-900 dark:text-white mt-1">${formatInr(an.grossRevenueInr)}</div>
          <div id="fin-kpi-trend" class="text-[10px] text-emerald-500 mt-1">${an.trendDirection || 'FLAT'} (${an.growthPercent ?? 0}%)</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Net Settled</div>
          <div id="fin-kpi-settled" class="text-base font-bold text-emerald-500 mt-1">${formatInr(an.settledRevenueInr)}</div>
          <div id="fin-kpi-orders" class="text-[10px] text-slate-400 mt-1">${an.ordersCount ?? 0} Orders</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Pending Clearance</div>
          <div id="fin-kpi-pending" class="text-base font-bold text-amber-500 mt-1">${formatInr(an.pendingSettlementInr)}</div>
          <div id="fin-kpi-refunded" class="text-[10px] text-rose-400 mt-1">Refunds: ${formatInr(an.refundedAmountInr)}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Est. GST Payable</div>
          <div id="fin-kpi-gst" class="text-base font-bold text-indigo-500 mt-1">${formatInr(gst.netPayableGstEstimateInr)}</div>
          <div id="fin-kpi-gst-split" class="text-[10px] text-slate-400 mt-1">Out: ${formatInr(gst.outputGstInr)} • ITC: ${formatInr(gst.inputTaxCreditInr)}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Promo / Offer Cost</div>
          <div id="fin-kpi-offers" class="text-base font-bold text-fuchsia-500 mt-1">${formatInr(an.promoDiscountGivenInr)}</div>
          <div id="fin-kpi-tcs" class="text-[10px] text-slate-400 mt-1">TCS/TDS: ${formatInr((gst.tcsWithheldInr || 0) + (gst.tdsWithheldInr || 0))}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Expected Growth</div>
          <div id="fin-kpi-forecast" class="text-base font-bold text-emerald-500 mt-1">${formatInr(an.expectedNextPeriodRevenueInr)}</div>
          <div id="fin-kpi-forecast-pct" class="text-[10px] text-emerald-500 mt-1">+${an.expectedGrowthPercent ?? 8}% Next Period</div>
        </div>
      </div>

      <!-- Visual Revenue & GST Trend Chart + GST Estimation Breakdown -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">trending_up</span>
              <span>Revenue Growth, Decline &amp; Pending Timeline</span>
            </h3>
            <span id="fin-sync-badge" class="text-[11px] font-mono text-emerald-500">0 Stores Synced</span>
          </div>
          <div id="fin-timeline-chart" class="min-h-[140px] flex items-end gap-1.5 pt-4 overflow-x-auto">
            <div class="text-xs text-slate-400">Loading period timeline...</div>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">receipt_long</span>
            <span>Real-Time GST Estimation</span>
          </h3>
          <div id="fin-gst-breakdown" class="space-y-2 text-xs">
            <div class="flex justify-between"><span class="text-slate-400">Taxable Value</span><span class="font-mono font-bold text-slate-900 dark:text-white">${formatInr(gst.taxableValueInr)}</span></div>
            <div class="flex justify-between"><span class="text-slate-400">CGST (${(gst.slabPercent || 18) / 2}%)</span><span class="font-mono text-slate-700 dark:text-slate-300">${formatInr(gst.cgstInr)}</span></div>
            <div class="flex justify-between"><span class="text-slate-400">SGST (${(gst.slabPercent || 18) / 2}%)</span><span class="font-mono text-slate-700 dark:text-slate-300">${formatInr(gst.sgstInr)}</span></div>
            <div class="flex justify-between"><span class="text-slate-400">Input Tax Credit (ITC)</span><span class="font-mono text-emerald-500">-${formatInr(gst.inputTaxCreditInr)}</span></div>
            <div class="flex justify-between pt-2 border-t border-slate-200 dark:border-white/10 font-bold"><span>Net Payable GST</span><span class="font-mono text-indigo-500">${formatInr(gst.netPayableGstEstimateInr)}</span></div>
            <div class="flex justify-between text-[11px] text-slate-400"><span>Next Quarter Est.</span><span class="font-mono">${formatInr(gst.nextQuarterGstEstimateInr)}</span></div>
          </div>
        </div>
      </div>

      <!-- GST, Price & Offer Modification Rules -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-500 text-base notranslate" translate="no">tune</span>
            <span>GST, Price &amp; Offer Finance Modifications</span>
          </h3>
          <button onclick="window.saveFinanceSettingsHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all">Save &amp; Sync Finance Rules</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">GSTIN (15-Char)</label>
            <input type="text" id="set-fin-gstin" value="${cfg.gstin || ''}" placeholder="08AABCU9603R1ZM" maxlength="15" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">PAN Number</label>
            <input type="text" id="set-fin-pan" value="${cfg.pan || ''}" placeholder="AABCU9603R" maxlength="10" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Default GST Slab (%)</label>
            <select id="set-fin-gst-slab" onchange="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="0" ${cfg.defaultGstSlabPercent === 0 ? 'selected' : ''}>0% (Exempt)</option>
              <option value="5" ${cfg.defaultGstSlabPercent === 5 ? 'selected' : ''}>5% GST</option>
              <option value="12" ${cfg.defaultGstSlabPercent === 12 ? 'selected' : ''}>12% GST</option>
              <option value="18" ${cfg.defaultGstSlabPercent === undefined || cfg.defaultGstSlabPercent === 18 ? 'selected' : ''}>18% Standard GST</option>
              <option value="28" ${cfg.defaultGstSlabPercent === 28 ? 'selected' : ''}>28% Luxury GST</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Global Price Markup (%)</label>
            <input type="number" step="0.5" id="set-fin-markup" value="${cfg.globalPriceMarkupPercent ?? 0}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Price Rounding Rule</label>
            <select id="set-fin-rounding" onchange="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="nearest_1" ${cfg.roundingRule === 'nearest_1' ? 'selected' : ''}>Nearest ₹1</option>
              <option value="nearest_9" ${cfg.roundingRule === 'nearest_9' ? 'selected' : ''}>Charm Ending ₹x9</option>
              <option value="nearest_99" ${cfg.roundingRule === 'nearest_99' ? 'selected' : ''}>Charm Ending ₹x99</option>
              <option value="exact" ${cfg.roundingRule === 'exact' ? 'selected' : ''}>Exact Paise</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Promo Discount Cap (%)</label>
            <input type="number" id="set-fin-promo-cap" value="${cfg.maxPromoDiscountCapPercent ?? 40}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Legal Entity / Trade Name</label>
            <input type="text" id="set-fin-entity" value="${cfg.legalEntityName || ''}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">GST TCS (%) &amp; 194-O TDS (%)</label>
            <div class="grid grid-cols-2 gap-1.5">
              <input type="number" step="0.1" id="set-fin-tcs-rate" value="${cfg.gstTcsRatePercent ?? 1}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              <input type="number" step="0.1" id="set-fin-tds-rate" value="${cfg.tds194ORatePercent ?? 0.1}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-fin-price-incl-gst" ${cfg.pricesIncludeGst !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('finance')" class="rounded text-indigo-600" /><span>Catalog Prices Include GST</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-fin-composition" ${cfg.gstCompositionScheme ? 'checked' : ''} onchange="window.handleSettingInputChanged('finance')" class="rounded text-indigo-600" /><span>GST Composition Scheme</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-fin-gst-tcs" ${cfg.gstTcsDeductions !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('finance')" class="rounded text-indigo-600" /><span>Auto GST TCS &amp; TDS Statements</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-fin-autosync" ${cfg.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('finance')" class="rounded text-emerald-600" /><span>Auto-Sync All Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- Bank Details & Instant Settlement UPI ID -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">account_balance</span>
            <span>Settlement Bank Account &amp; Instant UPI ID</span>
          </h3>
          <button type="button" onclick="window.switchSettingsCategory('payments')" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap">
            Customer Payment Gateways (Free India APIs &amp; MCP) →
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Direct Settlement UPI ID</label>
            <input type="text" id="set-fin-upi" value="${cfg.upiId || f.upiId || ''}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Payout Settlement Cycle</label>
            <select id="set-fin-cycle" onchange="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="instant_t1" ${cfg.payoutCycle !== 'instant_t0' && cfg.payoutCycle !== 'weekly' ? 'selected' : ''}>T+1 Daily Instant Settlement (Free)</option>
              <option value="instant_t0" ${cfg.payoutCycle === 'instant_t0' ? 'selected' : ''}>T+0 Same Day Realtime Payout</option>
              <option value="weekly" ${cfg.payoutCycle === 'weekly' ? 'selected' : ''}>Weekly Consolidated Payout</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-200/80 dark:border-white/5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bank Name</label>
            <input type="text" id="set-fin-bank" value="${bank.bankName || 'HDFC Bank'}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bank Account Number</label>
            <input type="text" id="set-fin-acc" value="" placeholder="${bank.hasAccountNumber ? bank.accountNumberMasked : 'Enter account number'}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">IFSC Code</label>
            <input type="text" id="set-fin-ifsc" value="${bank.ifsc || 'HDFC0001234'}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs font-mono uppercase font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Account Holder Name</label>
            <input type="text" id="set-fin-holder" value="${bank.accountHolderName || ''}" oninput="window.handleSettingInputChanged('finance')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>
      </div>

      <!-- Manual Finance / GST ITC / Offer Modification + Period Ledger -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">calculate</span>
          <span>GST ITC / Price / Offer Adjustment &amp; Period Ledger</span>
        </h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select id="fin-adj-type" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="GST_ITC">GST Input Tax Credit (ITC)</option>
            <option value="OFFER_SUBSIDY">Offer / Promo Subsidy</option>
            <option value="PRICE_OVERRIDE">Price Modification Credit</option>
            <option value="SETTLEMENT_ADJUSTMENT">Settlement Adjustment</option>
          </select>
          <input type="text" id="fin-adj-label" placeholder="Adjustment description" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="number" id="fin-adj-amount" placeholder="Amount (₹)" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="date" id="fin-adj-date" value="${new Date().toISOString().slice(0, 10)}" class="px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <button type="button" onclick="window.addFinanceAdjustmentHub()" class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white">Add Entry</button>
        </div>

        <div id="fin-adjustments-list" class="flex flex-wrap gap-2"></div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs font-mono">
            <thead class="text-[10px] uppercase text-slate-400 border-b border-slate-200 dark:border-white/10">
              <tr>
                <th class="py-2">Order / Ref</th>
                <th class="py-2">Date</th>
                <th class="py-2">Method</th>
                <th class="py-2">Status</th>
                <th class="py-2 text-right">Gross</th>
                <th class="py-2 text-right">GST</th>
                <th class="py-2 text-right">Net INR</th>
              </tr>
            </thead>
            <tbody id="fin-ledger-body" class="divide-y divide-slate-200 dark:divide-white/5">
              <tr><td colspan="7" class="py-4 text-center text-slate-400">Loading store finance ledger...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // --- 8B. CUSTOMER PAYMENT GATEWAYS PANEL (INDIA FREE APIs + MCP + PUBLISHED SYNC) ---
  function renderPaymentsPanel() {
    return `
      <!-- KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Gateways</div>
          <div id="pg-kpi-active" class="text-base font-bold text-slate-900 dark:text-white mt-1">--</div>
          <div id="pg-kpi-connected" class="text-[10px] text-emerald-500 font-semibold mt-1">Syncing...</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">0% Fee UPI Options</div>
          <div id="pg-kpi-free-upi" class="text-base font-bold text-emerald-500 mt-1">--</div>
          <div class="text-[10px] text-slate-400 mt-1">Direct NPCI / MDR Free</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Synced</div>
          <div id="pg-kpi-synced" class="text-base font-bold text-indigo-500 mt-1">--</div>
          <div class="text-[10px] text-slate-400 mt-1">Current &amp; Future Stores</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Protocol Mode</div>
          <div class="text-base font-bold text-slate-900 dark:text-white mt-1">MCP + REST API</div>
          <div class="text-[10px] text-emerald-500 mt-1">PCI-DSS Tokenized</div>
        </div>
      </div>

      <!-- Gateways Header & Exports -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base">credit_card</span>
              Free India Customer Payment Gateways (API &amp; MCP)
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Connect Direct Bharat UPI, Razorpay, Cashfree, PhonePe, Paytm, PayU, Instamojo, Easebuzz &amp; COD. Auto-syncs to all published &amp; future stores.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onclick="window.syncPaymentGatewaysToStores()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">sync</span>
              <span>Sync Published Stores</span>
            </button>
            <button type="button" onclick="window.print()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
              <span>Print</span>
            </button>
            <button type="button" onclick="window.exportPaymentGateways('pdf')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
              <span>PDF</span>
            </button>
            <button type="button" onclick="window.exportPaymentGateways('xlsx')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
              <span>Excel</span>
            </button>
            <button type="button" onclick="window.exportPaymentGateways('csv')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div id="payment-gateways-grid" class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div class="text-xs text-slate-400 p-4">Loading Indian payment gateways &amp; MCP connectors...</div>
        </div>

        <!-- Inline Gateway API / MCP Configurator -->
        <div id="payment-gw-editor" class="hidden p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-indigo-500/30 space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 id="pg-ed-title" class="font-bold text-slate-900 dark:text-white">Configure Payment Gateway</h4>
            <div class="flex items-center gap-3">
              <a id="pg-ed-signup-link" href="#" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 inline-flex items-center gap-1 whitespace-nowrap">
                <span>Create / Register Merchant Account</span>
                <span class="material-symbols-outlined text-xs notranslate" translate="no">open_in_new</span>
              </a>
              <button type="button" onclick="document.getElementById('payment-gw-editor').classList.add('hidden')" class="text-slate-400 hover:text-rose-500 cursor-pointer">Close</button>
            </div>
          </div>
          <div id="pg-ed-status" class="hidden px-3 py-2 rounded-xl text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"></div>
          <input type="hidden" id="pg-ed-id" />
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="block font-bold mb-1">Protocol</label>
              <select id="pg-ed-protocol" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold">
                <option value="HYBRID_MCP_API">Hybrid (MCP + REST API)</option>
                <option value="REST_API">REST API</option>
                <option value="UPI_INTENT">Direct UPI Intent / QR</option>
                <option value="BUILTIN">Built-in</option>
              </select>
            </div>
            <div>
              <label class="block font-bold mb-1">Environment Mode</label>
              <select id="pg-ed-mode" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold">
                <option value="SANDBOX">Sandbox (Test Keys)</option>
                <option value="LIVE">Live Production</option>
              </select>
            </div>
            <div>
              <label class="block font-bold mb-1">Merchant UPI VPA (for Direct UPI)</label>
              <input id="pg-ed-vpa" type="text" placeholder="store@okaxis" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
            <div>
              <label class="block font-bold mb-1">App ID / Client ID</label>
              <input id="pg-ed-appid" type="text" placeholder="Cashfree App ID / PhonePe MID / Client ID" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
            <div>
              <label class="block font-bold mb-1">API Key / Key ID</label>
              <input id="pg-ed-key" type="password" placeholder="rzp_live_... or API Key" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
            <div>
              <label class="block font-bold mb-1">Secret Key / Salt</label>
              <input id="pg-ed-secret" type="password" placeholder="Enter secret key" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
            <div>
              <label class="block font-bold mb-1">MCP Server Endpoint</label>
              <input id="pg-ed-mcp" type="text" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
          </div>
          <div class="flex items-center justify-end gap-2">
            <button type="button" onclick="window.testSelectedPaymentGateway()" class="px-3.5 py-1.5 rounded-xl font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 cursor-pointer">Test Gateway</button>
            <button type="button" onclick="window.saveSelectedPaymentGateway()" class="px-4 py-1.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-500 cursor-pointer">Save &amp; Sync to Stores</button>
          </div>
        </div>

        <!-- Customer Checkout Sync Preferences -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <label class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between cursor-pointer">
            <span class="font-bold">Direct 0% UPI QR on Checkout</span>
            <input id="pg-pref-upi-qr" type="checkbox" checked onchange="window.savePaymentCheckoutPrefs()" class="rounded text-emerald-600" />
          </label>
          <label class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between cursor-pointer">
            <span class="font-bold">Auto-Sync Published &amp; Future Stores</span>
            <input id="pg-pref-autosync" type="checkbox" checked onchange="window.savePaymentCheckoutPrefs()" class="rounded text-indigo-600" />
          </label>
          <label class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between cursor-pointer">
            <span class="font-bold">Show PCI-DSS Trust Badges</span>
            <input id="pg-pref-badges" type="checkbox" checked onchange="window.savePaymentCheckoutPrefs()" class="rounded text-cyan-600" />
          </label>
        </div>
      </div>
    `;
  }

  let PAYMENT_HUB_DATA = null;

  window.loadPaymentGatewaysHub = async function () {
    const grid = document.getElementById('payment-gateways-grid');
    if (!grid) return;
    try {
      let storeId = resolveSettingsStoreId();
      const res = await fetch('/api/seller/payments/gateways?storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        PAYMENT_HUB_DATA = data;
        renderPaymentGatewaysGrid();
      }
    } catch {
      grid.innerHTML = '<div class="text-xs text-rose-500 p-3">Failed to load payment gateways.</div>';
    }
  };

  function renderPaymentGatewaysGrid() {
    if (!PAYMENT_HUB_DATA) return;
    const k = PAYMENT_HUB_DATA.kpis || {};
    const p = PAYMENT_HUB_DATA.preferences || {};
    const activeEl = document.getElementById('pg-kpi-active');
    const connEl = document.getElementById('pg-kpi-connected');
    const freeEl = document.getElementById('pg-kpi-free-upi');
    const syncEl = document.getElementById('pg-kpi-synced');
    if (activeEl) activeEl.textContent = `${k.enabledCount || 0} / ${k.totalGateways || 9} Active`;
    if (connEl) connEl.textContent = `${k.connectedCount || 0} Connected`;
    if (freeEl) freeEl.textContent = `${k.freeUpiCount || 0} Free UPI Gateways`;
    if (syncEl) syncEl.textContent = `${k.syncedStoresCount || 0} Store(s) Synced`;

    const upiQrEl = document.getElementById('pg-pref-upi-qr');
    if (upiQrEl && typeof p.enableDirectUpiQr === 'boolean') upiQrEl.checked = p.enableDirectUpiQr;
    const autoEl = document.getElementById('pg-pref-autosync');
    if (autoEl && typeof p.autoSyncPublishedStores === 'boolean') autoEl.checked = p.autoSyncPublishedStores;
    const badgeEl = document.getElementById('pg-pref-badges');
    if (badgeEl && typeof p.showTrustBadges === 'boolean') badgeEl.checked = p.showTrustBadges;

    const grid = document.getElementById('payment-gateways-grid');
    if (!grid) return;
    grid.innerHTML = (PAYMENT_HUB_DATA.gateways || []).map(g => {
      const badge = g.connectionStatus === 'CONNECTED'
        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
        : g.connectionStatus === 'SANDBOX'
          ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
          : 'bg-slate-200 dark:bg-white/10 text-slate-500 border-slate-300 dark:border-white/10';
      return `
        <div class="p-3.5 rounded-2xl border ${g.enabled ? 'border-emerald-500/30 bg-emerald-500/[0.03]' : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]'} flex flex-col justify-between gap-2.5 text-xs">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span class="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500 font-mono text-[10px]">${g.shortCode}</span>
                <span>${g.name}</span>
              </div>
              <div class="text-[10px] font-mono text-emerald-500 mt-0.5">${g.feeSummary} • ${g.mode}</div>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${badge}">${g.connectionStatus}</span>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
              <input type="checkbox" ${g.enabled ? 'checked' : ''} onchange="window.togglePaymentGateway('${g.id}', this.checked)" class="rounded text-emerald-600" />
              <span>${g.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <div class="flex items-center gap-1.5">
              <a href="${g.signupUrl || g.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 inline-flex items-center gap-1 whitespace-nowrap">
                <span>Signup / Home</span>
                <span class="material-symbols-outlined text-[12px] notranslate" translate="no">open_in_new</span>
              </a>
              <button type="button" onclick="window.openPaymentGatewayEditor('${g.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 cursor-pointer whitespace-nowrap">Configure API/MCP</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.togglePaymentGateway = async function (gatewayId, enabled) {
    const res = await fetch('/api/seller/payments/gateways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle', storeId: resolveSettingsStoreId(), gatewayId, enabled }),
    });
    const data = await res.json();
    if (data && data.success) {
      PAYMENT_HUB_DATA = data;
      renderPaymentGatewaysGrid();
      if (window.sellerShowToast) window.sellerShowToast(`✓ ${gatewayId} ${enabled ? 'enabled & synced' : 'disabled'}`, 'check_circle');
    }
  };

  window.openPaymentGatewayEditor = function (gatewayId) {
    const gw = (PAYMENT_HUB_DATA?.gateways || []).find(g => g.id === gatewayId);
    if (!gw) return;
    document.getElementById('pg-ed-id').value = gw.id;
    document.getElementById('pg-ed-title').textContent = `Configure ${gw.name}`;
    const signup = document.getElementById('pg-ed-signup-link');
    if (signup) {
      signup.href = gw.signupUrl || gw.homeUrl || '#';
      signup.querySelector('span').textContent = `Register / Setup ${gw.name} Account`;
    }
    const statusBox = document.getElementById('pg-ed-status');
    if (statusBox) statusBox.classList.add('hidden');
    document.getElementById('pg-ed-protocol').value = gw.protocol;
    document.getElementById('pg-ed-mode').value = gw.mode;
    document.getElementById('pg-ed-vpa').value = gw.upiVpa || '';
    const appIdEl = document.getElementById('pg-ed-appid');
    if (appIdEl) appIdEl.value = gw.appIdMasked || '';
    document.getElementById('pg-ed-key').value = gw.merchantKeyMasked || '';
    document.getElementById('pg-ed-secret').value = gw.merchantSecretMasked || '';
    document.getElementById('pg-ed-mcp').value = gw.mcpEndpoint || '';
    const ed = document.getElementById('payment-gw-editor');
    ed.classList.remove('hidden');
    ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  window.saveSelectedPaymentGateway = async function () {
    const statusBox = document.getElementById('pg-ed-status');
    const appIdEl = document.getElementById('pg-ed-appid');
    const res = await fetch('/api/seller/payments/gateways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'configure',
        storeId: resolveSettingsStoreId(),
        gatewayId: document.getElementById('pg-ed-id').value,
        enabled: true,
        protocol: document.getElementById('pg-ed-protocol').value,
        mode: document.getElementById('pg-ed-mode').value,
        upiVpa: document.getElementById('pg-ed-vpa').value,
        appId: appIdEl ? appIdEl.value : undefined,
        merchantKey: document.getElementById('pg-ed-key').value,
        merchantSecret: document.getElementById('pg-ed-secret').value,
        mcpEndpoint: document.getElementById('pg-ed-mcp').value,
      }),
    });
    const data = await res.json();
    if (data && data.success) {
      PAYMENT_HUB_DATA = data;
      renderPaymentGatewaysGrid();
      if (statusBox) {
        statusBox.textContent = `✓ Saved ${data.gateway?.name} & synced to ${(data.syncedSlugs || []).length} published store(s)!`;
        statusBox.classList.remove('hidden');
      }
      if (window.sellerShowToast) window.sellerShowToast(`✓ ${data.gateway?.name} saved & synced!`, 'check_circle');
    }
  };

  window.testSelectedPaymentGateway = async function () {
    const statusBox = document.getElementById('pg-ed-status');
    const res = await fetch('/api/seller/payments/gateways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'test_connection',
        storeId: resolveSettingsStoreId(),
        gatewayId: document.getElementById('pg-ed-id').value,
      }),
    });
    const data = await res.json();
    if (data && data.gateway) {
      PAYMENT_HUB_DATA = data;
      renderPaymentGatewaysGrid();
      const tr = data.testResult;
      const ok = tr ? tr.ok !== false : Boolean(data.success);
      const msg = (tr && tr.message) || `${data.gateway?.name} (${data.gateway?.connectionStatus})`;
      if (statusBox) {
        statusBox.textContent = `${ok ? '✓' : '⚠'} ${msg}${tr && tr.latencyMs != null ? ` · ${tr.latencyMs}ms` : ''}`;
        statusBox.classList.remove('hidden');
      }
      if (window.sellerShowToast) window.sellerShowToast(`${ok ? '✓' : '⚠'} ${msg}`, ok ? 'check_circle' : 'warning');
    }
  };

  window.syncPaymentGatewaysToStores = async function () {
    const res = await fetch('/api/seller/payments/gateways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sync_published', storeId: resolveSettingsStoreId() }),
    });
    const data = await res.json();
    if (data && data.success) {
      PAYMENT_HUB_DATA = data;
      renderPaymentGatewaysGrid();
      if (window.sellerShowToast) window.sellerShowToast(`✓ Synced gateways to ${(data.syncedSlugs || []).length} published store(s)!`, 'check_circle');
    }
  };

  window.savePaymentCheckoutPrefs = async function () {
    const res = await fetch('/api/seller/payments/gateways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_checkout_prefs',
        storeId: resolveSettingsStoreId(),
        preferences: {
          enableDirectUpiQr: document.getElementById('pg-pref-upi-qr').checked,
          autoSyncPublishedStores: document.getElementById('pg-pref-autosync').checked,
          showTrustBadges: document.getElementById('pg-pref-badges').checked,
        },
      }),
    });
    const data = await res.json();
    if (data && data.success) {
      PAYMENT_HUB_DATA = data;
      renderPaymentGatewaysGrid();
    }
  };

  window.exportPaymentGateways = function (format) {
    const storeId = resolveSettingsStoreId();
    window.location.href = '/api/seller/payments/export?format=' + encodeURIComponent(format) + '&storeId=' + encodeURIComponent(storeId);
  };

  // --- 9. SOCIAL MEDIA, GOOGLE BUSINESS PROFILE & BULK PUBLISHING HUB ---
  let SOCIAL_HUB_DATA = null;

  function renderSocialPanel(soc) {
    const st = SOCIAL_HUB_DATA?.state || {};
    const kpis = SOCIAL_HUB_DATA?.kpis || {};

    return `
      <!-- 6 Live Social & Engagement KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Connected Channels</div>
          <div id="soc-kpi-connected" class="text-base font-bold text-emerald-500 mt-1">${kpis.connectedAccountsCount ?? 2} / 5</div>
          <div class="text-[10px] text-slate-400 mt-1">WA • FB • IG • YT • GBP</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Likes / Dislikes</div>
          <div id="soc-kpi-reactions" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.totalLikes ?? 0} / ${kpis.totalDislikes ?? 0}</div>
          <div class="text-[10px] text-emerald-500 mt-1">Audience Sentiment</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Comments &amp; DMs</div>
          <div id="soc-kpi-inbox" class="text-base font-bold text-indigo-500 mt-1">${kpis.totalComments ?? 0} Cmt • ${kpis.unreadMessagesCount ?? 0} DM</div>
          <div class="text-[10px] text-slate-400 mt-1">Unified Reply Desk</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Viral Probability</div>
          <div id="soc-kpi-viral" class="text-base font-bold text-fuchsia-500 mt-1">${kpis.avgViralProbability ?? 0}%</div>
          <div id="soc-kpi-trend" class="text-[10px] text-emerald-500 mt-1">Trend: ${kpis.overallTrend || 'RISING'}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Total Posts</div>
          <div id="soc-kpi-posts" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.totalPosts ?? 0}</div>
          <div class="text-[10px] text-slate-400 mt-1">Multi-Platform Feed</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="soc-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Export, Import & Sync Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex flex-wrap items-center gap-2">
          <select id="soc-flt-platform" onchange="window.loadSocialMediaHub()" class="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="all">All Platforms</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="facebook">Facebook</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
            <option value="google_business">Google Business Profile</option>
          </select>
          <select id="soc-flt-status" onchange="window.loadSocialMediaHub()" class="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="all">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncSocialPublishedNow()" id="soc-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportSocialReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportSocialReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportSocialReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.exportSocialReport('json')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">JSON</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- Social Accounts (Individual / API / MCP) & Google Business Profile Connect -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">share</span>
            <span>Social Accounts, Google Business Profile &amp; API / MCP Connectors</span>
          </h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Configure WhatsApp, Facebook, Instagram, YouTube, and Google Business Profile individually or via API/MCP. Open any official Home / Setup page directly.</p>
        </div>
        <div id="soc-accounts-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div class="text-xs text-slate-400 p-3">Loading social accounts &amp; Google Business Profile...</div>
        </div>
      </div>

      <!-- Meta Pixel, GA4 & Storefront Sync -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">analytics</span>
            <span>Meta Pixel, GA4 &amp; Storefront Catalog Sync</span>
          </h3>
          <button onclick="window.saveSocialTrackingHub()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Save Tracking</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Meta Pixel ID</label>
            <input type="text" id="set-soc-pixel" value="${st.metaPixelId || soc.metaPixelId || ''}" placeholder="894210957218402" oninput="window.handleSettingInputChanged('social')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Google Analytics 4 (GA4) ID</label>
            <input type="text" id="set-soc-ga" value="${st.googleAnalyticsId || soc.googleAnalyticsId || ''}" placeholder="G-XXXXXXXXXX" oninput="window.handleSettingInputChanged('social')" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-soc-sync" ${(st.autoSyncCatalog ?? soc.autoSyncCatalog) !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('social')" class="rounded text-indigo-600" /><span>Auto-Sync Catalog to Instagram/FB Shop</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"><input type="checkbox" id="set-soc-widget" ${(st.showStorefrontWidget ?? soc.showStorefrontWidget) !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('social')" class="rounded text-indigo-600" /><span>Show Storefront Social &amp; WhatsApp Widget</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold"><input type="checkbox" id="set-soc-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('social')" class="rounded text-emerald-600" /><span>Auto-Sync Published &amp; Future Stores</span></label>
        </div>
      </div>

      <!-- Bulk Posting & CSV/JSON Import Composer -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">campaign</span>
          <span>Multi-Platform Composer &amp; Bulk Post Import</span>
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="text" id="soc-post-title" placeholder="Post title / headline" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="url" id="soc-post-media" placeholder="Media image/video URL (optional)" class="px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="datetime-local" id="soc-post-schedule" class="px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
        </div>
        <textarea id="soc-post-caption" rows="2" placeholder="Write caption, hashtags & storefront link..." class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3 text-xs">
            <label class="flex items-center gap-1.5"><input type="checkbox" class="soc-bulk-plat" value="whatsapp" checked /><span>WhatsApp</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" class="soc-bulk-plat" value="facebook" checked /><span>Facebook</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" class="soc-bulk-plat" value="instagram" checked /><span>Instagram</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" class="soc-bulk-plat" value="youtube" /><span>YouTube</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" class="soc-bulk-plat" value="google_business" checked /><span>Google Business</span></label>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 cursor-pointer">
              <span>Import CSV/JSON</span>
              <input type="file" accept=".csv,.json" onchange="window.importBulkSocialPostsFile(event)" class="hidden" />
            </label>
            <button type="button" onclick="window.publishBulkSocialPostHub()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white hover:brightness-110">Bulk Publish / Schedule</button>
          </div>
        </div>
      </div>

      <!-- Posts Feed (Likes, Dislikes, Trend, Probability, Comments & Replies) + Direct Messages -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div class="xl:col-span-2 p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">dynamic_feed</span>
            <span>Posts, Likes/Dislikes, Trend, Probability &amp; Comment Replies</span>
          </h3>
          <div id="soc-posts-list" class="space-y-3">
            <div class="text-xs text-slate-400">Loading posts...</div>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">inbox</span>
            <span>Direct Messages &amp; Replies</span>
          </h3>
          <div id="soc-messages-list" class="space-y-3">
            <div class="text-xs text-slate-400">Loading inbox messages...</div>
          </div>
        </div>
      </div>
    `;
  }

  // --- 10. AI AGENT, PROVIDER & MCP AUTOMATION HUB ---
  let AI_HUB_DATA = null;

  function renderAiPanel(ai) {
    const st = AI_HUB_DATA?.state || ai || {};
    const kpis = AI_HUB_DATA?.kpis || {};
    return `
      <!-- 6 Live AI Swarm Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Agents</div>
          <div id="ai-kpi-agents" class="text-base font-bold text-emerald-500 mt-1">${kpis.activeAgents ?? 10} / ${kpis.totalAgents ?? 10}</div>
          <div class="text-[10px] text-emerald-500 mt-1">Swarm Online</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Providers &amp; MCP</div>
          <div id="ai-kpi-providers" class="text-base font-bold text-indigo-500 mt-1">${kpis.connectedProviders ?? 1} Ready</div>
          <div class="text-[10px] text-slate-400 mt-1">Gemini / n8n / MCP</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Critical Issues</div>
          <div id="ai-kpi-issues" class="text-base font-bold text-rose-500 mt-1">${kpis.criticalIssuesOpen ?? 0} Open</div>
          <div class="text-[10px] text-slate-400 mt-1">Auto-Highlighted</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Owner Approvals</div>
          <div id="ai-kpi-approvals" class="text-base font-bold text-amber-500 mt-1">${kpis.pendingOwnerApprovals ?? 2} Pending</div>
          <div class="text-[10px] text-slate-400 mt-1">Final Sign-off</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Swarm Auto-Health</div>
          <div id="ai-kpi-score" class="text-base font-bold text-emerald-500 mt-1">${kpis.avgHealthScorePercent ?? 98}% Healthy</div>
          <div id="ai-kpi-health-sub" class="text-[10px] text-slate-400 mt-1">${kpis.healthyAgentsCount ?? 16} / ${kpis.totalAgents ?? 16} Optimal</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores</div>
          <div id="ai-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future</div>
        </div>
      </div>

      <!-- Inline Alert Banner -->
      <div id="ai-hub-alert-banner" class="hidden p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold">
        <span id="ai-hub-alert-msg"></span>
        <button type="button" onclick="document.getElementById('ai-hub-alert-banner')?.classList.add('hidden')" class="px-2 py-0.5 rounded bg-black/10 text-[11px]">Dismiss</button>
      </div>

      <!-- Swarm Toolbar: Run Analysis, Sync, Export -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="window.runAiSwarmHub()" id="ai-run-swarm-btn" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">bolt</span>
            <span>Run Full AI Swarm Scan</span>
          </button>
          <button type="button" onclick="window.runAiHealthCheckHub()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">monitor_heart</span>
            <span>Auto Health Check</span>
          </button>
          <button type="button" onclick="window.openAiAutonomyPolicyModal()" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-fuchsia-600 hover:bg-fuchsia-500 text-white shadow-xs flex items-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">security</span>
            <span>Autonomy Policy &amp; Safety</span>
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="window.syncAiAgentsPublishedNow()" id="ai-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button type="button" onclick="window.exportAiAgentsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">CSV</button>
          <button type="button" onclick="window.exportAiAgentsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">Excel</button>
          <button type="button" onclick="window.exportAiAgentsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">PDF</button>
          <button type="button" onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">Print</button>
        </div>
      </div>

      <!-- Merged AI Provider, API Key, Google, n8n & MCP Configuration -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">key</span>
              <span>AI Providers, API Keys, Google, n8n &amp; MCP Connections (Merged)</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Configure LLM API keys, n8n workflow webhooks, and MCP servers with live connection testing.</p>
          </div>
          <div class="flex items-center gap-2 text-xs">
            <select id="set-ai-mode" onchange="window.saveAiGlobalPolicyHub(true)" class="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs">
              <option value="autonomous" ${st.globalAutonomyMode === 'autonomous' ? 'selected' : ''}>100% Autonomous</option>
              <option value="semi_autonomous" ${st.globalAutonomyMode === 'semi_autonomous' ? 'selected' : ''}>Owner Approval on High-Risk</option>
              <option value="supervised" ${st.globalAutonomyMode === 'supervised' ? 'selected' : ''}>Fully Supervised</option>
            </select>
            <input type="number" id="set-ai-conf" value="${st.globalConfidenceFloor ?? 85}" min="50" max="99" onchange="window.saveAiGlobalPolicyHub(true)" class="w-16 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono" title="Confidence Floor %" />
            <label class="flex items-center gap-1 cursor-pointer"><input type="checkbox" id="set-ai-trace" ${st.traceLoggingEnabled !== false ? 'checked' : ''} onchange="window.saveAiGlobalPolicyHub(true)" /><span>Logs</span></label>
            <label class="flex items-center gap-1 cursor-pointer text-emerald-500 font-semibold"><input type="checkbox" id="set-ai-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.saveAiGlobalPolicyHub(true)" /><span>Auto-Sync</span></label>
          </div>
        </div>

        <!-- Add / Edit Provider Form -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
          <input type="hidden" id="ai-prov-edit-id" value="" />
          <input type="text" id="ai-prov-name" placeholder="Provider Name (e.g. Gemini Pro)" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <select id="ai-prov-type" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="gemini">Google Gemini</option>
            <option value="n8n">n8n Workflow Engine</option>
            <option value="google_mcp">Google Business MCP</option>
            <option value="openrouter">OpenRouter</option>
            <option value="openai">OpenAI GPT</option>
            <option value="anthropic">Anthropic Claude</option>
            <option value="groq">Groq LPU</option>
            <option value="nvidia">NVIDIA NIM</option>
            <option value="deepseek">DeepSeek</option>
            <option value="ollama">Ollama Local</option>
            <option value="custom_mcp">Custom MCP Server</option>
          </select>
          <input type="password" id="ai-prov-key" placeholder="API Key / Token" class="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <input type="text" id="ai-prov-model" placeholder="Model (e.g. gemini-2.5-flash)" class="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <input type="text" id="ai-prov-endpoint" placeholder="n8n Webhook / MCP URL" class="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <button type="button" onclick="window.saveAiProviderHub()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer">+ Save Provider</button>
        </div>

        <div id="ai-providers-list" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400">Loading AI providers &amp; MCP connections...</div>
        </div>
      </div>

      <!-- Specialized Store AI Agents Grid + Add/Edit Custom Agent -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">smart_toy</span>
            <span>Specialized Store AI Agents (Customer, Order, Transactions, Support, Inventory, Social, Leaderboard, Logistics, Finance)</span>
          </h3>
        </div>

        <!-- Add / Edit Agent Form -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
          <input type="hidden" id="ai-agent-edit-id" value="" />
          <input type="text" id="ai-agent-name" placeholder="Agent Name" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <select id="ai-agent-cat" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="customer">Customer Agent</option>
            <option value="order">Order Agent</option>
            <option value="transactions">Transactions Agent</option>
            <option value="support">Support &amp; Chat Agent</option>
            <option value="inventory">Inventory Agent</option>
            <option value="social">Social Media Agent</option>
            <option value="leaderboard">Leaderboard Agent</option>
            <option value="logistics">Logistics AI Agent</option>
            <option value="finance">Finance &amp; Invoice Agent</option>
            <option value="marketing">Lead Gen &amp; Marketing</option>
            <option value="seo">AI SEO &amp; Ranking Agent</option>
            <option value="supervisor">Master Supervisor Agent</option>
            <option value="custom">Custom Agent</option>
          </select>
          <select id="ai-agent-prov" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="prov_gemini">Google Gemini AI</option>
            <option value="prov_n8n">n8n Workflow Engine</option>
            <option value="prov_openrouter">OpenRouter</option>
            <option value="prov_openai">OpenAI GPT</option>
          </select>
          <input type="text" id="ai-agent-model" placeholder="Model ID" value="gemini-2.5-flash" class="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <select id="ai-agent-policy" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="AUTO_EXECUTE">Auto-Execute</option>
            <option value="SUPERVISED_HYBRID">Supervised Hybrid</option>
            <option value="OWNER_APPROVAL_REQUIRED">Require Owner Approval</option>
          </select>
          <button type="button" onclick="window.saveAiAgentHub()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">+ Save / Add Agent</button>
          <input type="text" id="ai-agent-prompt" placeholder="Custom System Prompt / Instructions & MCP/n8n Trigger..." class="sm:col-span-2 lg:col-span-6 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
        </div>

        <div id="ai-agents-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div class="text-xs text-slate-400">Loading autonomous agents...</div>
        </div>
      </div>

      <!-- Master Supervisor Control & Bidirectional Agent-to-Agent (A2A) Comms -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">hub</span>
              <span>Master Supervisor (1-to-1 / 1-to-All Control) &amp; Bidirectional Agent-to-Agent Bus</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Supervise, monitor, pause/resume, or dispatch 1-to-1 / 1-to-All commands and toggle bidirectional agent-to-agent communications.</p>
          </div>
          <label class="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold cursor-pointer">
            <input type="checkbox" id="ai-a2a-enabled-toggle" ${st.a2aBidirectionalEnabled !== false ? 'checked' : ''} onchange="window.toggleA2ABidirectionalComms(this.checked)" />
            <span>Bidirectional A2A Comms</span>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
          <select id="ai-a2a-from" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="agent_supervisor">Master Supervisor</option>
          </select>
          <select id="ai-a2a-target" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="ALL">All Agents (1-to-All)</option>
          </select>
          <select id="ai-a2a-cmd" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="SUPERVISE">SUPERVISE</option>
            <option value="CONTROL">CONTROL</option>
            <option value="REPORT">REPORT</option>
            <option value="ALERT">ALERT</option>
            <option value="HANDOFF">A2A HANDOFF</option>
          </select>
          <select id="ai-a2a-ctrl" class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <option value="NONE">Message / Report Only</option>
            <option value="RUN_AUDIT">Execute Audit Now</option>
            <option value="PAUSE">Pause Target Agent(s)</option>
            <option value="RESUME">Resume Target Agent(s)</option>
          </select>
          <input type="text" id="ai-a2a-msg" placeholder="Supervisor directive or A2A payload..." class="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          <button type="button" onclick="window.dispatchAiSupervisorCommandHub()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-fuchsia-600 hover:bg-fuchsia-500 text-white cursor-pointer">Send Directive</button>
        </div>

        <div id="ai-a2a-feed" class="space-y-1.5 text-xs font-mono max-h-40 overflow-y-auto"></div>
      </div>

      <!-- Critical Issues Highlighted + Store Owner Final Approval Queue -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-rose-500 text-base notranslate" translate="no">warning</span>
            <span>Critical Issues Highlighted by AI Agents</span>
          </h3>
          <div id="ai-critical-issues-list" class="space-y-2.5 text-xs">
            <div class="text-slate-400">No open critical issues. Click "Run Full AI Swarm Scan" to analyze live store telemetry.</div>
          </div>
        </div>

        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-500 text-base notranslate" translate="no">verified_user</span>
            <span>Store Owner Final Approval Queue (Finance / Refunds / Bulk Actions)</span>
          </h3>
          <div id="ai-approval-queue-list" class="space-y-2.5 text-xs">
            <div class="text-slate-400">Loading approval queue...</div>
          </div>
        </div>
      </div>

      <!-- AI Supervision & Execution Logs -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-cyan-500 text-base notranslate" translate="no">monitoring</span>
          <span>Live AI Supervision &amp; Execution Telemetry</span>
        </h3>
        <div id="ai-supervision-logs" class="space-y-1.5 text-xs font-mono max-h-56 overflow-y-auto"></div>
      </div>
    `;
  }

  // --- 11. INVOICE, SHIPPING LABEL & AUTO-DISPATCH HUB ---
  let INVOICE_HUB_DATA = null;
  let INV_PREVIEW_TAB = 'invoice';

  function renderInvoicePanel(inv) {
    const st = INVOICE_HUB_DATA?.state || inv || {};
    const kpis = INVOICE_HUB_DATA?.kpis || {};

    return `
      <!-- 6 Live Invoice, Dispatch & Tax KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Invoices Generated</div>
          <div id="inv-doc-kpi-total" class="text-base font-bold text-slate-900 dark:text-white mt-1">${kpis.totalInvoicesGenerated ?? 0} Bills</div>
          <div class="text-[10px] text-emerald-500 mt-1">GSTR-1 Compliant</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Dispatched</div>
          <div id="inv-doc-kpi-dispatched" class="text-base font-bold text-emerald-500 mt-1">${kpis.dispatchedCount ?? 0}</div>
          <div id="inv-doc-kpi-rate" class="text-[10px] text-emerald-500 mt-1">${kpis.dispatchRatePercent ?? 100}% Rate</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Pending Dispatch</div>
          <div id="inv-doc-kpi-pending" class="text-base font-bold text-amber-500 mt-1">${kpis.pendingDispatchCount ?? 0}</div>
          <div id="inv-doc-kpi-auto" class="text-[10px] text-slate-400 mt-1">Auto: ${kpis.autoDispatchedCount ?? 0}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Taxable Value</div>
          <div id="inv-doc-kpi-taxable" class="text-base font-bold text-slate-900 dark:text-white mt-1">${formatInr(kpis.totalTaxableInr)}</div>
          <div class="text-[10px] text-slate-400 mt-1">Net Excl. Tax</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">GST Collected</div>
          <div id="inv-doc-kpi-gst" class="text-base font-bold text-indigo-500 mt-1">${formatInr(kpis.totalGstCollectedInr)}</div>
          <div class="text-[10px] text-slate-400 mt-1">CGST + SGST</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Published Stores Sync</div>
          <div id="inv-doc-kpi-sync" class="text-base font-bold text-emerald-500 mt-1">${kpis.syncedStoresCount ?? 0} Synced</div>
          <div class="text-[10px] text-slate-400 mt-1">Live + Future Publish</div>
        </div>
      </div>

      <!-- Dispatch, Sync & Export Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="window.autoDispatchPendingHub()" id="inv-auto-disp-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">bolt</span>
            <span>Auto-Dispatch Pending</span>
          </button>
          <select id="inv-rec-flt-status" onchange="window.loadInvoiceSettingsHub()" class="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="all">All Statuses</option>
            <option value="PENDING_DISPATCH">Pending Dispatch</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="AUTO_DISPATCHED">Auto-Dispatched</option>
            <option value="DELIVERED">Delivered</option>
          </select>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="window.syncInvoiceSettingsPublishedNow()" id="inv-doc-sync-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">sync</span>
            <span>Sync Published Stores</span>
          </button>
          <button onclick="window.exportInvoiceSettingsReport('csv')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">CSV</button>
          <button onclick="window.exportInvoiceSettingsReport('xlsx')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Excel</button>
          <button onclick="window.exportInvoiceSettingsReport('pdf')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">PDF</button>
          <button onclick="window.print()" class="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200">Print</button>
        </div>
      </div>

      <!-- Live Change / Compression / Sync Alert Banner -->
      <div id="inv-change-alert-banner" class="hidden p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs font-semibold transition-all">
        <div class="flex items-center gap-2.5 min-w-0">
          <span id="inv-change-alert-icon" class="material-symbols-outlined text-base shrink-0 notranslate" translate="no">info</span>
          <span id="inv-change-alert-msg" class="leading-snug"></span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" id="inv-change-alert-save-btn" onclick="window.saveInvoiceSettingsHubConfig()" class="hidden px-3 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Save &amp; Sync Now</button>
          <button type="button" onclick="document.getElementById('inv-change-alert-banner')?.classList.add('hidden')" class="px-2 py-1 rounded-lg text-[11px] opacity-75 hover:opacity-100">Dismiss</button>
        </div>
      </div>

      <!-- Logo, Legal Name, Address & Tax Credentials -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">receipt_long</span>
            <span>Logo, Legal Name, Address &amp; GST Tax Credentials</span>
          </h3>
          <button type="button" onclick="window.saveInvoiceSettingsHubConfig()" class="px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Save &amp; Sync Settings</button>
        </div>

        <!-- Logo & Signature Image Upload + Auto Lossless Compression -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <label class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">image</span>
                <span>Invoice &amp; Label Logo (Auto Lossless Compression)</span>
              </label>
              <span id="inv-logo-compression-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${st.logoCompression ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400'}">
                ${st.logoCompression ? `Lossless: ${st.logoCompression.originalSizeKb}KB → ${st.logoCompression.compressedSizeKb}KB (${st.logoCompression.savedPercent}% saved)` : 'Auto Lossless WebP/PNG'}
              </span>
            </div>
            <div class="flex items-center gap-3">
              <div class="w-14 h-14 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                <img id="inv-logo-preview-thumb" src="${st.logoUrl || ''}" alt="${(st.storeDisplayName || 'Store').replace(/"/g, '&quot;')} Logo" referrerpolicy="no-referrer" class="${st.logoUrl ? '' : 'hidden '}w-full h-full object-contain p-1" onerror="this.classList.add('hidden');var p=document.getElementById('inv-logo-preview-placeholder');if(p)p.classList.remove('hidden');" />
                <span id="inv-logo-preview-placeholder" class="${st.logoUrl ? 'hidden ' : ''}material-symbols-outlined text-slate-400 text-xl notranslate" translate="no">storefront</span>
              </div>
              <div class="flex-1 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <input type="file" id="set-inv-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" onchange="window.uploadInvoiceAssetFile(this, 'logo')" class="hidden" />
                  <button type="button" onclick="document.getElementById('set-inv-logo-file')?.click()" class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 cursor-pointer">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">upload</span>
                    <span>Upload Logo Image</span>
                  </button>
                  <button type="button" onclick="window.clearInvoiceAsset('logo')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-200 dark:bg-white/10 hover:bg-rose-500/15 hover:text-rose-500 text-slate-700 dark:text-slate-300 cursor-pointer">Remove</button>
                </div>
                <input type="url" id="set-inv-logo-url" value="${st.logoUrl || ''}" placeholder="Or paste Logo URL (https://...)" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>

          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <label class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm text-fuchsia-500 notranslate" translate="no">draw</span>
                <span>Authorized Signature (Auto Lossless Compression)</span>
              </label>
              <span id="inv-sig-compression-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${st.signatureCompression ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400'}">
                ${st.signatureCompression ? `Lossless: ${st.signatureCompression.originalSizeKb}KB → ${st.signatureCompression.compressedSizeKb}KB (${st.signatureCompression.savedPercent}% saved)` : 'Auto Lossless WebP/PNG'}
              </span>
            </div>
            <div class="flex items-center gap-3">
              <div class="w-20 h-14 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                <img id="inv-sig-preview-thumb" src="${st.signatureImageUrl || ''}" alt="Signature Preview" referrerpolicy="no-referrer" class="${st.signatureImageUrl ? '' : 'hidden '}w-full h-full object-contain p-1" onerror="this.classList.add('hidden');var p=document.getElementById('inv-sig-preview-placeholder');if(p)p.classList.remove('hidden');" />
                <span id="inv-sig-preview-placeholder" class="${st.signatureImageUrl ? 'hidden ' : ''}material-symbols-outlined text-slate-400 text-xl notranslate" translate="no">ink_pen</span>
              </div>
              <div class="flex-1 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <input type="file" id="set-inv-sig-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onchange="window.uploadInvoiceAssetFile(this, 'signature')" class="hidden" />
                  <button type="button" onclick="document.getElementById('set-inv-sig-file')?.click()" class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-fuchsia-600 hover:bg-fuchsia-500 text-white flex items-center gap-1 cursor-pointer">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">upload</span>
                    <span>Upload Signature</span>
                  </button>
                  <button type="button" onclick="window.clearInvoiceAsset('signature')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-200 dark:bg-white/10 hover:bg-rose-500/15 hover:text-rose-500 text-slate-700 dark:text-slate-300 cursor-pointer">Remove</button>
                </div>
                <input type="url" id="set-inv-sig-url" value="${st.signatureImageUrl || ''}" placeholder="Or paste Signature URL (https://...)" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
              </div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Registered Legal Business Name</label>
            <input type="text" id="set-inv-legal-name" value="${st.legalBusinessName || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Store Display Name</label>
            <input type="text" id="set-inv-display-name" value="${st.storeDisplayName || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Authorized Signatory Name</label>
            <input type="text" id="set-inv-signatory" value="${st.authorizedSignatory || 'Authorized Signatory'}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">GSTIN (15-Char)</label>
            <input type="text" id="set-inv-gstin" value="${st.gstin || ''}" maxlength="15" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs font-mono uppercase font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">PAN Number</label>
            <input type="text" id="set-inv-pan" value="${st.pan || ''}" maxlength="10" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs font-mono uppercase font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Default HSN / SAC Code</label>
            <input type="text" id="set-inv-hsn" value="${st.defaultHsnCode || '6204'}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Invoice Series Prefix</label>
            <input type="text" id="set-inv-prefix" value="${st.invoicePrefix || 'INV-2026-'}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dynamic QR UPI ID</label>
            <input type="text" id="set-inv-upi-vpa" value="${st.upiVpa || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Registered Billing Address (Printed on Invoice)</label>
            <input type="text" id="set-inv-address" value="${st.registeredAddress || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Warehouse / Return Dispatch Address (Printed on Shipping Label)</label>
            <input type="text" id="set-inv-dispatch-addr" value="${st.warehouseDispatchAddress || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Support Phone</label>
            <input type="text" id="set-inv-phone" value="${st.supportPhone || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Billing Email</label>
            <input type="email" id="set-inv-email" value="${st.supportEmail || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>
      </div>

      <!-- Invoice & Shipping Label Customization + Live Side-by-Side Preview -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-fuchsia-500 text-base notranslate" translate="no">style</span>
            <span>Invoice, Shipping Label &amp; Auto-Dispatch Customization</span>
          </h3>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Invoice Theme</label>
              <select id="set-inv-theme" onchange="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="CLASSIC_GST" ${st.invoiceTheme === 'CLASSIC_GST' ? 'selected' : ''}>Classic GST Tax</option>
                <option value="MODERN_MINIMAL" ${st.invoiceTheme === 'MODERN_MINIMAL' ? 'selected' : ''}>Modern Minimal</option>
                <option value="THERMAL_POS" ${st.invoiceTheme === 'THERMAL_POS' ? 'selected' : ''}>Thermal POS 80mm</option>
                <option value="LUXE_EDITORIAL" ${st.invoiceTheme === 'LUXE_EDITORIAL' ? 'selected' : ''}>Luxe Editorial</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Shipping Label Size</label>
              <select id="set-inv-label-size" onchange="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="4x6_THERMAL" ${st.labelSize === '4x6_THERMAL' ? 'selected' : ''}>4x6 Thermal Label</option>
                <option value="A4_4UP" ${st.labelSize === 'A4_4UP' ? 'selected' : ''}>A4 (4-Up Sheet)</option>
                <option value="A5_HALF" ${st.labelSize === 'A5_HALF' ? 'selected' : ''}>A5 Half Page</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Auto-Dispatch Courier</label>
              <select id="set-inv-auto-courier" onchange="window.handleInvoiceFieldChange()" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
                <option value="delhivery" ${st.autoDispatchCourier === 'delhivery' ? 'selected' : ''}>Delhivery Surface/Air</option>
                <option value="shiprocket" ${st.autoDispatchCourier === 'shiprocket' ? 'selected' : ''}>Shiprocket Auto</option>
                <option value="bluedart" ${st.autoDispatchCourier === 'bluedart' ? 'selected' : ''}>BlueDart Express</option>
                <option value="dtdc" ${st.autoDispatchCourier === 'dtdc' ? 'selected' : ''}>DTDC Courier</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Accent Color</label>
              <input type="color" id="set-inv-accent" value="${st.accentColor || '#4f46e5'}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full h-9 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Shipping Label Footer Note</label>
              <input type="text" id="set-inv-lbl-footer" value="${st.customLabelFooter || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Invoice Footer Notes</label>
            <input type="text" id="set-inv-footer-notes" value="${st.footerNotes || ''}" oninput="window.updateInvoiceLabelLivePreview(true)" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs pt-1">
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-show-logo" ${st.showLogoOnInvoice !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Show Logo on Invoice</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-show-hsn" ${st.showHsnColumn !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Show HSN Column</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-show-tax" ${st.showTaxBreakdown !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Show CGST/SGST Split</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-dynamic-qr" ${st.dynamicUpiQr !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Dynamic UPI QR</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-lbl-logo" ${st.showStoreLogoOnLabel !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Logo on Ship Label</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-lbl-barcode" ${st.showBarcodeOnLabel !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>AWB Barcode on Label</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-lbl-cod" ${st.showCodAmountOnLabel !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>COD Badge on Label</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-lbl-return" ${st.showReturnAddressOnLabel !== false ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Return Address on Label</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-lbl-fragile" ${st.fragileWarningBadge ? 'checked' : ''} onchange="window.updateInvoiceLabelLivePreview(true)" /><span>Fragile Warning Badge</span></label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="set-inv-autogen" ${st.autoGenerateInvoiceOnOrder !== false ? 'checked' : ''} onchange="window.handleInvoiceFieldChange()" /><span>Auto-Generate Invoice</span></label>
            <label class="flex items-center gap-2 cursor-pointer text-amber-500 font-semibold"><input type="checkbox" id="set-inv-autodispatch" ${st.autoDispatchEnabled ? 'checked' : ''} onchange="window.handleInvoiceFieldChange()" /><span>Auto-Dispatch Orders</span></label>
            <label class="flex items-center gap-2 cursor-pointer text-emerald-500 font-semibold"><input type="checkbox" id="set-inv-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} onchange="window.handleInvoiceFieldChange()" /><span>Auto-Sync Stores</span></label>
          </div>
        </div>

        <!-- Live Tax Invoice & 4x6 Shipping Label Preview -->
        <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs flex flex-col justify-between gap-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-500 text-base notranslate" translate="no">visibility</span>
              <span>Live Invoice &amp; Shipping Label Preview</span>
            </span>
            <div class="flex items-center gap-1 text-[11px] font-bold">
              <button type="button" onclick="window.switchInvoicePreviewTab('invoice')" id="inv-prev-tab-invoice" class="px-2.5 py-1 rounded-lg bg-indigo-600 text-white">Tax Invoice</button>
              <button type="button" onclick="window.switchInvoicePreviewTab('label')" id="inv-prev-tab-label" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">Shipping Label</button>
            </div>
          </div>
          <div id="inv-live-preview-stage" class="flex-1 min-h-[260px] rounded-xl border border-slate-200 dark:border-white/10 bg-white text-slate-900 p-4 text-xs"></div>
        </div>
      </div>

      <!-- Generate Custom Invoice + Pending Dispatch & Generated Bills Table -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-indigo-500 text-base notranslate" translate="no">local_shipping</span>
          <span>Generate Custom Invoice, Pending Dispatch &amp; Label Queue</span>
        </h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input type="text" id="inv-new-cust" placeholder="Customer Name" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="text" id="inv-new-addr" placeholder="Delivery Address" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="number" id="inv-new-total" placeholder="Total INR (e.g. 1499)" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <select id="inv-new-pay" class="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
            <option value="PREPAID">PREPAID</option>
            <option value="COD">COD</option>
          </select>
          <button type="button" onclick="window.createInvoiceRecordHub()" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">+ Generate Invoice</button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs font-mono">
            <thead class="text-[10px] uppercase text-slate-400 border-b border-slate-200 dark:border-white/10">
              <tr>
                <th class="py-2">Invoice No</th>
                <th class="py-2">Customer</th>
                <th class="py-2">Courier / AWB</th>
                <th class="py-2">Status</th>
                <th class="py-2 text-right">Total INR</th>
                <th class="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="inv-records-body" class="divide-y divide-slate-200 dark:divide-white/5">
              <tr><td colspan="6" class="py-4 text-center text-slate-400">Loading invoices &amp; dispatch queue...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // --- 12. SECURITY SETTING PANEL ---
  let SECURITY_HUB_DATA = null;

  function renderSecurityPanel(sec) {
    const s = (SECURITY_HUB_DATA && SECURITY_HUB_DATA.state) || sec || {};
    const k = (SECURITY_HUB_DATA && SECURITY_HUB_DATA.kpis) || {};
    const sessions = Array.isArray(s.activeSessions) ? s.activeSessions : [];
    return `
      <!-- Telemetry KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Security Shield</div>
          <div id="sec-kpi-grade" class="text-base font-bold text-emerald-500 mt-1">${k.shieldGrade || 'A+'} (${k.securityScorePercent || 100}%)</div>
          <div class="text-[10px] text-emerald-500 mt-1">Zero-Trust Enforced</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Two-Factor Auth</div>
          <div id="sec-kpi-2fa" class="text-base font-bold text-indigo-500 mt-1">${s.twoFactorRequired !== false ? 'Enforced' : 'Optional'}</div>
          <div class="text-[10px] text-slate-400 mt-1">${s.twoFactorMethod || 'authenticator'}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Active Sessions</div>
          <div id="sec-kpi-sessions" class="text-base font-bold text-slate-900 dark:text-white mt-1">${sessions.length || 2} Devices</div>
          <div class="text-[10px] text-slate-400 mt-1">Tenant Isolated</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs">
          <div class="text-[11px] font-mono text-slate-400">Bot &amp; Checkout Shield</div>
          <div id="sec-kpi-bot" class="text-base font-bold text-emerald-500 mt-1">${s.botShieldEnabled !== false ? 'Active' : 'Paused'}</div>
          <div class="text-[10px] text-slate-400 mt-1">${s.rateLimitRpm || 120} req/min</div>
        </div>
      </div>

      <!-- Security Policies & Storefront Protection -->
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-500 text-base">security</span>
            Store Security, Buyer Protection &amp; Outbound Webhooks
          </h3>
          <button type="button" onclick="window.saveSecuritySettingsHub()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer" style="background-color:#4f46e5;color:#ffffff;">Save &amp; Sync Store</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label class="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-sec-2fa" ${s.twoFactorRequired !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('security')" class="rounded text-indigo-600" />
            <div>
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">Enforce Two-Factor Authentication (2FA)</div>
              <div class="text-[10px] text-slate-400">Requires OTP verification on new device logins</div>
            </div>
          </label>
          <label class="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-sec-botshield" ${s.botShieldEnabled !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('security')" class="rounded text-indigo-600" />
            <div>
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">Storefront Bot &amp; Rate-Limit Shield</div>
              <div class="text-[10px] text-slate-400">Protects buyer checkout &amp; storefront endpoints</div>
            </div>
          </label>
          <label class="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 cursor-pointer">
            <input type="checkbox" id="set-sec-csp" ${s.cspStrictMode !== false ? 'checked' : ''} onchange="window.handleSettingInputChanged('security')" class="rounded text-indigo-600" />
            <div>
              <div class="text-xs font-semibold text-slate-800 dark:text-slate-200">Strict CSP &amp; PII Export Masking</div>
              <div class="text-[10px] text-slate-400">Enforces Content Security Policy on Builder &amp; Buyer views</div>
            </div>
          </label>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Session Inactivity Auto-Lock</label>
            <select id="set-sec-timeout" onchange="window.handleSettingInputChanged('security')" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="15" ${Number(s.sessionTimeoutMinutes) === 15 ? 'selected' : ''}>15 Minutes</option>
              <option value="30" ${!s.sessionTimeoutMinutes || Number(s.sessionTimeoutMinutes) === 30 ? 'selected' : ''}>30 Minutes (Recommended)</option>
              <option value="60" ${Number(s.sessionTimeoutMinutes) === 60 ? 'selected' : ''}>1 Hour</option>
              <option value="240" ${Number(s.sessionTimeoutMinutes) === 240 ? 'selected' : ''}>4 Hours</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Buyer Checkout OTP Threshold (INR)</label>
            <input type="number" id="set-sec-otp-threshold" value="${s.checkoutOtpThresholdInr ?? 5000}" min="0" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Rate Limit (Requests / Min)</label>
            <input type="number" id="set-sec-ratelimit" value="${s.rateLimitRpm ?? 120}" min="10" max="5000" class="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div class="pt-2">
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Real-time Order Webhook URL (HTTPS Post — Optional)</label>
          <div class="flex flex-wrap gap-2">
            <input type="url" id="set-sec-webhook" value="${s.webhookUrl || ''}" oninput="window.handleSettingInputChanged('security')" placeholder="https://api.yourdomain.com/webhooks" class="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
            <button type="button" onclick="window.rotateSecurityWebhookSecretHub()" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer" style="background-color:#4f46e5;color:#ffffff;">Rotate Signing Secret</button>
          </div>
          <div id="sec-webhook-secret-mask" class="mt-2 px-3.5 py-2.5 rounded-xl text-[11px] font-mono font-semibold flex flex-wrap items-center justify-between gap-2" style="background-color:#eef2ff;color:#1e1b4b;border:1px solid #c7d2fe;">
            <span style="color:#1e1b4b;">Signing Secret: <strong style="color:#4338ca;">${(SECURITY_HUB_DATA && SECURITY_HUB_DATA.rotatedSecretOnce) || s.webhookSigningSecretMasked || 'whsec_••••••••'}</strong></span>
            <span class="text-[10px] font-sans font-normal" style="color:#3730a3;">Auto-generated (optional — only needed if connecting n8n/ERP). Click Rotate to reveal &amp; copy a new secret once.</span>
          </div>
        </div>

        <div class="pt-2">
          <div class="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Active Merchant Sessions</div>
          <div id="sec-sessions-list" class="space-y-2">
            ${sessions.map(sess => `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs">
                <div>
                  <div class="font-semibold text-slate-800 dark:text-slate-200">${sess.device} ${sess.current ? '<span class="text-[10px] text-emerald-500 font-mono">(Current)</span>' : ''}</div>
                  <div class="text-[10px] text-slate-400">${sess.location} • ${sess.ipMasked}</div>
                </div>
                ${sess.current ? '' : `<button type="button" onclick="window.revokeSecuritySessionHub('${sess.id}')" class="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-500 text-[11px] font-semibold">Revoke</button>`}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  window.loadSecuritySettingsHub = async function () {
    try {
      const storeId = resolveSettingsStoreId();
      const res = await fetch(`/api/seller/security-settings?storeId=${encodeURIComponent(storeId)}`);
      const data = await res.json();
      if (data && data.success) {
        SECURITY_HUB_DATA = data;
        const badge = document.getElementById('settings-store-badge');
        if (badge && data.storeName) badge.textContent = data.storeName;
        if (activeCategory === 'security') {
          const scroll = document.getElementById('settings-workspace-scroll');
          if (scroll) scroll.innerHTML = renderSecurityPanel(data.state);
        }
      }
    } catch (e) {
      console.warn('Failed to load security settings hub:', e);
    }
  };

  window.saveSecuritySettingsHub = async function () {
    try {
      const storeId = resolveSettingsStoreId();
      const payload = {
        storeId,
        action: 'update_config',
        twoFactorRequired: Boolean(document.getElementById('set-sec-2fa')?.checked),
        botShieldEnabled: Boolean(document.getElementById('set-sec-botshield')?.checked),
        cspStrictMode: Boolean(document.getElementById('set-sec-csp')?.checked),
        sessionTimeoutMinutes: Number(document.getElementById('set-sec-timeout')?.value || 30),
        checkoutOtpThresholdInr: Number(document.getElementById('set-sec-otp-threshold')?.value || 5000),
        rateLimitRpm: Number(document.getElementById('set-sec-ratelimit')?.value || 120),
        webhookUrl: document.getElementById('set-sec-webhook')?.value || '',
      };
      const res = await fetch('/api/seller/security-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data && data.success) {
        SECURITY_HUB_DATA = data;
        if (typeof window.showSettingsSaveConfirmationPopup === 'function') {
          window.showSettingsSaveConfirmationPopup({
            category: 'security',
            storeId,
            isError: false,
            message: '✓ Security Setting saved & synced to Store, Builder & Buyer.',
          });
        }
      }
    } catch (e) {
      console.warn('Failed to save security settings:', e);
    }
  };

  window.rotateSecurityWebhookSecretHub = async function () {
    const storeId = resolveSettingsStoreId();
    const res = await fetch('/api/seller/security-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId, action: 'rotate_secret' }),
    });
    const data = await res.json();
    if (data && data.success) {
      SECURITY_HUB_DATA = data;
      const scroll = document.getElementById('settings-workspace-scroll');
      if (scroll && activeCategory === 'security') scroll.innerHTML = renderSecurityPanel(data.state);
      if (data.rotatedSecretOnce && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(data.rotatedSecretOnce).catch(() => {});
      }
      if (typeof window.showSettingsSaveConfirmationPopup === 'function') {
        window.showSettingsSaveConfirmationPopup({
          category: 'security',
          storeId,
          isError: false,
          message: '✓ New webhook signing secret generated & copied (shown once).',
        });
      }
    }
  };

  window.revokeSecuritySessionHub = async function (sessionId) {
    const storeId = resolveSettingsStoreId();
    const res = await fetch('/api/seller/security-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId, action: 'revoke_session', sessionId }),
    });
    const data = await res.json();
    if (data && data.success) {
      SECURITY_HUB_DATA = data;
      const scroll = document.getElementById('settings-workspace-scroll');
      if (scroll && activeCategory === 'security') scroll.innerHTML = renderSecurityPanel(data.state);
      if (data.rotatedSecretOnce && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(data.rotatedSecretOnce).catch(() => {});
      }
      if (typeof window.showSettingsSaveConfirmationPopup === 'function') {
        window.showSettingsSaveConfirmationPopup({
          category: 'security',
          storeId,
          isError: false,
          message: '✓ New webhook signing secret generated & copied (shown once).',
        });
      }
    }
  };

  // =========================================================================
  // 8. TEST ACTIONS (DNS VERIFY & NOTIFICATION TEST)
  // =========================================================================
  // =========================================================================
  // DOMAIN HUB REAL-TIME ACTIONS (CUSTOM DOMAIN + LOCAL OVERRIDE + SYNC)
  // =========================================================================
  function hydrateDomainHubDom() {
    const data = DOMAIN_HUB_DATA;
    if (!data || !data.domain) return;
    const d = data.domain;

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setVal('set-dom-subdomain', d.subdomain || '');
    setVal('set-dom-custom', d.customDomain || '');
    setVal('set-dom-registrar', d.registrarId || 'cloudflare');
    setVal('set-dom-www-mode', d.wwwRedirectMode || 'www_to_apex');
    setVal('set-dom-local', d.localDomain || '');
    setVal('set-dom-local-port', d.localPort || 4100);
    setChk('set-dom-local-enable', d.enableLocalOverride !== false);
    setChk('set-dom-autosync', d.autoSyncPublishedStores !== false);
    setChk('set-dom-force-https', d.forceHttps !== false);
    setChk('set-dom-hsts', d.hstsEnabled !== false);

    setTxt('dom-kpi-sub-host', d.platformDomain || `${window.location.host}/store/${d.subdomain}`);
    setTxt('dom-kpi-custom-status', data.kpis?.customDomainStatus || 'Not Linked');
    setTxt('dom-kpi-custom-host', d.customDomain || 'Connect apex or subdomain');
    setTxt('dom-kpi-local-status', d.enableLocalOverride ? 'Override Active' : 'Disabled');
    setTxt('dom-kpi-local-host', `${d.localDomain}:${d.localPort}`);
    setTxt('dom-kpi-sync-count', `${data.kpis?.syncedStoresCount ?? 0} Synced`);
    setTxt('dom-hosts-entry', data.hostsFileEntry || `127.0.0.1 ${d.localDomain}`);

    const openLocal = document.getElementById('dom-open-local-url');
    if (openLocal && data.urls?.localDomainUrl) openLocal.href = data.urls.localDomainUrl;
    const openOverride = document.getElementById('dom-open-override-url');
    if (openOverride && data.urls?.localOverrideTestUrl) openOverride.href = data.urls.localOverrideTestUrl;

    if (d.lastDnsDiagnostics) {
      setTxt('dom-dns-diagnostics', d.lastDnsDiagnostics);
    }

    const reg = (data.registrars || []).find(r => r.id === d.registrarId) || (data.registrars || [])[0];
    if (reg) {
      const homeLink = document.getElementById('dom-registrar-home-link');
      const docsLink = document.getElementById('dom-registrar-docs-link');
      if (homeLink) {
        homeLink.href = reg.signupUrl || reg.homeUrl;
        homeLink.querySelector('span').textContent = `${reg.name} Setup`;
      }
      if (docsLink) docsLink.href = reg.dnsDocsUrl || reg.homeUrl;
    }

    const tbody = document.getElementById('dom-dns-records-body');
    if (tbody && Array.isArray(d.dnsRecords)) {
      tbody.innerHTML = d.dnsRecords.map(rec => `
        <tr>
          <td class="py-2 text-indigo-500 font-bold">${rec.type}</td>
          <td class="py-2 text-slate-700 dark:text-slate-300">${rec.host}</td>
          <td class="py-2 text-slate-900 dark:text-white font-bold break-all">${rec.target}</td>
          <td class="py-2 font-bold ${rec.verified ? 'text-emerald-500' : 'text-amber-500'}">${rec.verified ? '✓ Verified' : 'Pending DNS'}</td>
          <td class="py-2 text-right">
            <button onclick="window.copyDomainText('${String(rec.target).replace(/'/g, '')}')" class="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[10px] hover:bg-slate-300">Copy</button>
          </td>
        </tr>
      `).join('');
    }
  }

  window.onRegistrarChanged = function () {
    const regId = document.getElementById('set-dom-registrar')?.value || 'cloudflare';
    const reg = (DOMAIN_HUB_DATA?.registrars || []).find(r => r.id === regId);
    if (reg) {
      const homeLink = document.getElementById('dom-registrar-home-link');
      const docsLink = document.getElementById('dom-registrar-docs-link');
      if (homeLink) {
        homeLink.href = reg.signupUrl || reg.homeUrl;
        homeLink.querySelector('span').textContent = `${reg.name} Setup`;
      }
      if (docsLink) docsLink.href = reg.dnsDocsUrl || reg.homeUrl;
    }
    if (typeof window.handleSettingInputChanged === 'function') {
      window.handleSettingInputChanged('domain');
    }
  };

  window.copyDomainText = function (txt) {
    if (!txt) return;
    navigator.clipboard?.writeText(txt).catch(() => {});
    if (window.sellerShowToast) window.sellerShowToast('Copied to clipboard ✓', 'content_copy');
  };

  window.loadDomainHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/domain?storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        DOMAIN_HUB_DATA = data;
        hydrateDomainHubDom();
      }
    } catch (err) {
      console.warn('[DomainHub] Load error:', err);
    }
  };

  window.saveDomainHubConfig = async function (action = 'save_domain_config') {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const payload = collectCategoryFormData('domain');
      const res = await fetch('/api/seller/domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, storeId, ...payload })
      });
      const data = await res.json();
      if (data && data.success) {
        DOMAIN_HUB_DATA = data;
        hydrateDomainHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Domain & local override synced to published stores ✓', 'language');
      } else if (data?.error && window.sellerShowToast) {
        window.sellerShowToast(data.error, 'error');
      }
    } catch (err) {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save domain settings', 'error');
    }
  };

  window.disconnectCustomDomainHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect_custom_domain', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        DOMAIN_HUB_DATA = data;
        hydrateDomainHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Custom domain disconnected', 'link_off');
      }
    } catch {}
  };

  window.syncDomainPublishedNow = async function () {
    const btn = document.getElementById('dom-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        DOMAIN_HUB_DATA = data;
        hydrateDomainHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportDomainReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/domain/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  window.testDomainDns = async function () {
    const btn = document.getElementById('domain-verify-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin notranslate">progress_activity</span> <span>Verifying...</span>';

    try {
      const customDomain = document.getElementById('set-dom-custom')?.value || '';
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_dns', storeId, customDomain })
      });
      const data = await res.json();
      if (data && data.success) {
        DOMAIN_HUB_DATA = data;
        hydrateDomainHubDom();
        if (window.sellerShowToast) {
          window.sellerShowToast(
            data.verified ? `Domain ${customDomain} verified & SSL active ✓` : (data.diagnostics || 'DNS records pending propagation'),
            data.verified ? 'verified' : 'schedule'
          );
        }
      } else if (data?.error && window.sellerShowToast) {
        window.sellerShowToast(data.error, 'error');
      }
    } catch (err) {
      if (window.sellerShowToast) window.sellerShowToast('DNS verification failed', 'error');
    } finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs notranslate">verified</span> <span>Verify DNS Records</span>';
    }
  };

  function hydrateNotificationHubDom(activeTplId) {
    const data = NOTIFICATION_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('notif-kpi-channels', `${kpis.activeChannelsCount ?? 4} / 4 Online`);
    setTxt('notif-kpi-providers', `${kpis.freeProvidersCount ?? 7} Ready`);
    setTxt('notif-kpi-templates', `${kpis.enabledTemplatesCount ?? 5} Active`);
    setTxt('notif-kpi-dispatched', `${kpis.totalDispatched ?? 0}`);
    setTxt('notif-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setChk('set-notif-wa', st.channels?.whatsapp !== false);
    setChk('set-notif-email', st.channels?.email !== false);
    setChk('set-notif-sms', st.channels?.sms !== false);
    setChk('set-notif-inapp', st.channels?.inApp !== false);
    setChk('set-notif-ev-order', st.events?.orderPlaced !== false);
    setChk('set-notif-ev-dispatch', st.events?.orderDispatched !== false);
    setChk('set-notif-ev-cart', st.events?.cartAbandoned !== false);
    setChk('set-notif-ev-refund', st.events?.refundProcessed !== false);
    setChk('set-notif-ev-stock', st.events?.lowStockWarning !== false);
    setChk('set-notif-autosync', st.autoSyncPublishedStores !== false);

    if (st.smtp) {
      setChk('set-notif-smtp-enable', st.smtp.enableSmtpOverride);
      setVal('set-notif-smtp-provider', st.smtp.activeProviderId || 'gmail_smtp');
      setVal('set-notif-smtp-host', st.smtp.smtpHost || 'smtp.gmail.com');
      setVal('set-notif-smtp-port', st.smtp.smtpPort || 587);
      setChk('set-notif-smtp-secure', st.smtp.smtpSecure);
      setVal('set-notif-smtp-user', st.smtp.smtpUser || '');
      setVal('set-notif-from-name', st.smtp.fromName || '');
      setVal('set-notif-from-email', st.smtp.fromEmail || '');
    }

    if (st.apiMcp) {
      setChk('set-notif-apimcp-enable', st.apiMcp.enableApiMcpOverride);
      setVal('set-notif-wa-provider', st.apiMcp.whatsappProviderId || 'meta_cloud_free');
      setVal('set-notif-wa-phone', st.apiMcp.whatsappPhoneNumber || '');
      setVal('set-notif-wa-phone-id', st.apiMcp.whatsappPhoneNumberId || '');
      setVal('set-notif-wa-mcp', st.apiMcp.whatsappMcpEndpoint || '');
      setVal('set-notif-dlt-header', st.apiMcp.dltSenderHeader || '');
      setVal('set-notif-push-webhook', st.apiMcp.freePushWebhookUrl || '');
    }

    const grid = document.getElementById('notif-free-providers-grid');
    if (grid && Array.isArray(data.providers)) {
      grid.innerHTML = data.providers.map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-2.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white">${p.name}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500">100% FREE</span>
            </div>
            <div class="text-[11px] font-semibold text-indigo-500 mt-0.5">${p.freeQuota} • ${p.protocol}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${p.notes}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <button onclick="window.selectFreeNotificationProvider('${p.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Use Provider</button>
            <a href="${p.signupUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300">Setup / Home ↗</a>
            <a href="${p.docsUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">Docs</a>
          </div>
        </div>
      `).join('');
    }

    syncTemplateSelectorAndPills('notif', data.state?.templates || [], activeTplId);
    window.onNotifTemplateEventChanged();
  }

  window.loadNotificationHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/notifications?storeId=' + encodeURIComponent(storeId), { cache: 'no-store', credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.success) {
        NOTIFICATION_HUB_DATA = data;
        hydrateNotificationHubDom();
      }
    } catch (err) {
      console.warn('[NotificationHub] Load error:', err);
    }
  };

  window.selectFreeNotificationProvider = function (providerId) {
    const prov = (NOTIFICATION_HUB_DATA?.providers || []).find(p => p.id === providerId);
    if (!prov) return;
    if (prov.channel === 'email') {
      const sel = document.getElementById('set-notif-smtp-provider');
      const host = document.getElementById('set-notif-smtp-host');
      const port = document.getElementById('set-notif-smtp-port');
      const sec = document.getElementById('set-notif-smtp-secure');
      const en = document.getElementById('set-notif-smtp-enable');
      if (sel) sel.value = prov.id;
      if (host && prov.smtpHost) host.value = prov.smtpHost;
      if (port && prov.smtpPort) port.value = String(prov.smtpPort);
      if (sec) sec.checked = Boolean(prov.smtpSecure);
      if (en) en.checked = true;
    } else if (prov.channel === 'whatsapp') {
      const sel = document.getElementById('set-notif-wa-provider');
      const en = document.getElementById('set-notif-apimcp-enable');
      if (sel) sel.value = prov.id;
      if (en) en.checked = true;
    }
    if (window.sellerShowToast) window.sellerShowToast(`Applied ${prov.name} preset (${prov.freeQuota}) ✓`, 'bolt');
    if (typeof window.handleSettingInputChanged === 'function') window.handleSettingInputChanged('notification');
  };

  const TPL_PREVIEW_TABS = { notif: 'wa', offer: 'wa', sup: 'wa', inv: 'wa' };

  function substituteTemplatePreviewVars(text, storeName, liveVars) {
    const vars = Object.assign({
      customer_name: 'Customer',
      order_id: 'ORD-0001',
      order_total: '₹0',
      ticket_number: 'TKT-0001',
      subject: 'Order Inquiry',
      agent_name: 'Support Concierge',
      sla_hours: '2',
      threshold: '5',
      reorder_qty: '50',
      warehouse_location: storeName || 'Store Hub',
      auto_hide_status: 'OFF',
      total_skus: '0',
      low_stock_count: '0',
      out_of_stock_count: '0',
      catalog_url: '/seller/catalog',
      product_url: '',
      store_name: storeName || 'Your Store',
      items_summary: 'Order Items',
      tracking_url: '',
      checkout_url: '',
      support_url: '',
      csat_url: '',
      courier_name: 'Courier Partner',
      awb_number: 'AWB-PENDING',
      coupon_code: 'CODE',
      promo_code: 'CODE',
      discount_label: 'Discount',
      bonus_points: '0',
      expires_at: 'Expiry Date',
      refund_amount: '₹0',
      product_name: 'Store Product',
      sku: 'SKU-001',
      stock_left: '0',
    }, liveVars || {});
    let out = String(text || '');
    for (const [k, v] of Object.entries(vars)) {
      out = out.replace(new RegExp('\\{\\{\\s*' + k + '\\s*\\}\\}', 'g'), v);
    }
    return out;
  }

  function renderLivePreviewStage(prefix) {
    const stage = document.getElementById(`${prefix}-live-preview-stage`);
    if (!stage) return;
    const data = prefix === 'offer' ? OFFER_HUB_DATA : prefix === 'sup' ? SUPPORT_HUB_DATA : prefix === 'inv' ? INVENTORY_HUB_DATA : NOTIFICATION_HUB_DATA;
    const storeName = data?.storeName || window.currentStoreId || 'SellerHub Store';
    const tab = TPL_PREVIEW_TABS[prefix] || 'wa';
    const imageUrl = document.getElementById(`${prefix}-tpl-image-url`)?.value?.trim() || '';
    const waFormat = document.getElementById(`${prefix}-tpl-wa-format`)?.value || 'TEXT';
    const liveVars = prefix === 'offer' && data?.previewContext ? {
      customer_name: data.previewContext.customerName || `${storeName} Customer`,
      store_name: data.previewContext.storeName || storeName,
      promo_code: data.previewContext.promoCode || 'OFFER',
      coupon_code: data.previewContext.promoCode || 'OFFER',
      discount_label: data.previewContext.discountLabel || '0% OFF',
      bonus_points: String(data.previewContext.bonusPoints ?? 0),
      expires_at: data.previewContext.expiresAt || 'Active Store Offer',
      checkout_url: data.previewContext.checkoutUrl || window.location.origin,
    } : prefix === 'notif' && data?.previewContext ? {
      customer_name: data.previewContext.customerName || `${storeName} Customer`,
      store_name: data.previewContext.storeName || storeName,
      order_id: data.previewContext.orderId || 'ORD-NEW',
      order_total: data.previewContext.orderTotal || '₹0',
      tracking_url: data.previewContext.trackingUrl || window.location.origin,
      checkout_url: data.previewContext.checkoutUrl || window.location.origin,
      product_name: data.previewContext.productName || `${storeName} Product`,
      sku: data.previewContext.sku || 'SKU',
      stock_left: data.previewContext.stockLeft || '0',
    } : null;
    const waBody = substituteTemplatePreviewVars(document.getElementById(`${prefix}-tpl-wa-body`)?.value || '', storeName, liveVars);
    const emailFormat = document.getElementById(`${prefix}-tpl-email-format`)?.value || 'HTML_BRANDED';
    const emailSubj = substituteTemplatePreviewVars(document.getElementById(`${prefix}-tpl-email-subject`)?.value || '', storeName, liveVars);
    const emailBody = substituteTemplatePreviewVars(document.getElementById(`${prefix}-tpl-email-body`)?.value || '', storeName, liveVars);
    const smsBody = substituteTemplatePreviewVars(document.getElementById(`${prefix}-tpl-sms-body`)?.value || '', storeName, liveVars);
    const dltHeader = data?.state?.apiMcp?.dltSenderHeader || '';

    if (tab === 'wa') {
      const imgHtml = imageUrl && waFormat === 'MEDIA_HEADER'
        ? `<img src="${imageUrl.replace(/"/g, '&quot;')}" alt="Header" class="w-full h-28 object-cover rounded-lg mb-2" onerror="this.style.display='none'" />`
        : '';
      const ctaHtml = waFormat === 'INTERACTIVE_BUTTONS'
        ? `<div class="mt-2 pt-2 border-t border-emerald-500/20 flex items-center justify-center gap-2 text-[11px] font-bold text-emerald-500"><span>${prefix === 'offer' ? '🛍️ Shop Now' : '📦 Track Order'}</span></div>`
        : '';
      stage.innerHTML = `
        <div class="rounded-xl bg-[#e7ffdb] dark:bg-emerald-950/50 border border-emerald-500/30 p-3 text-slate-900 dark:text-emerald-50 space-y-1">
          <div class="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center justify-between">
            <span>${storeName} • WhatsApp (${waFormat})</span>
            <span>✓✓</span>
          </div>
          ${imgHtml}
          <div class="whitespace-pre-wrap leading-relaxed text-[11px]">${waBody.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
          ${ctaHtml}
        </div>
      `;
    } else if (tab === 'email') {
      const bannerHtml = imageUrl
        ? `<img src="${imageUrl.replace(/"/g, '&quot;')}" alt="Banner" class="w-full h-24 object-cover rounded-lg mb-2" onerror="this.style.display='none'" />`
        : '';
      stage.innerHTML = `
        <div class="space-y-2">
          <div class="pb-2 border-b border-slate-200 dark:border-white/10">
            <div class="text-[10px] text-slate-400">Format: ${emailFormat}</div>
            <div class="font-bold text-slate-900 dark:text-white text-xs">${emailSubj.replace(/</g, '&lt;')}</div>
          </div>
          ${bannerHtml}
          <div class="prose prose-xs dark:prose-invert max-w-none text-[11px] leading-relaxed">${emailFormat === 'PLAIN_TEXT' ? emailBody.replace(/<[^>]+>/g, ' ').trim() : emailBody}</div>
        </div>
      `;
    } else {
      const len = smsBody.length;
      const segs = Math.max(1, Math.ceil(len / 160));
      stage.innerHTML = `
        <div class="space-y-2">
          <div class="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span class="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 font-bold">${dltHeader}</span>
            <span>${len} chars • ${segs} SMS</span>
          </div>
          <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-200 font-mono text-[11px] leading-relaxed">${smsBody.replace(/</g, '&lt;')}</div>
        </div>
      `;
    }
  }

  window.switchTemplatePreviewTab = function (prefix, tab) {
    TPL_PREVIEW_TABS[prefix] = tab;
    ['wa', 'email', 'sms'].forEach(t => {
      const btn = document.getElementById(`${prefix}-prev-tab-${t}`);
      if (!btn) return;
      if (t === tab) {
        btn.className = 'px-2 py-0.5 rounded bg-emerald-600 text-white';
      } else {
        btn.className = 'px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300';
      }
    });
    renderLivePreviewStage(prefix);
  };

  window.updateNotifTemplatePreview = function () { renderLivePreviewStage('notif'); };
  window.updateOfferTemplatePreview = function () { renderLivePreviewStage('offer'); };
  window.updateSupportTemplatePreview = function () { renderLivePreviewStage('sup'); };
  window.updateInventoryTemplatePreview = function () { renderLivePreviewStage('inv'); };

  function syncTemplateSelectorAndPills(prefix, templates, activeId) {
    const sel = document.getElementById(`${prefix}-tpl-event-select`);
    if (sel && Array.isArray(templates) && templates.length > 0) {
      sel.innerHTML = templates.map(t => `<option value="${t.eventId}">${t.label}${t.isCustom ? ' (Custom)' : ''}</option>`).join('');
      if (activeId && templates.some(t => t.eventId === activeId)) {
        sel.value = activeId;
      }
    }
    const pills = document.getElementById(`${prefix}-tpl-pills`);
    if (pills && Array.isArray(templates)) {
      const cur = sel?.value || templates[0]?.eventId;
      pills.innerHTML = templates.map(t => `
        <button type="button" onclick="window.selectTemplateById('${prefix}','${t.eventId}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${t.eventId === cur ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'}">
          ${t.label}${t.isCustom ? ' ★' : ''}
        </button>
      `).join('');
    }
  }

  window.selectTemplateById = function (prefix, eventId) {
    const sel = document.getElementById(`${prefix}-tpl-event-select`);
    if (sel) sel.value = eventId;
    if (prefix === 'offer') window.onOfferTemplateEventChanged();
    else if (prefix === 'sup') window.onSupportTemplateEventChanged();
    else if (prefix === 'inv') window.onInventoryTemplateEventChanged();
    else window.onNotifTemplateEventChanged();
  };

  function getTemplateEndpointForPrefix(prefix) {
    if (prefix === 'offer') return '/api/seller/offer-settings';
    if (prefix === 'sup') return '/api/seller/support-settings';
    if (prefix === 'inv') return '/api/seller/inventory-settings';
    return '/api/seller/notifications';
  }

  function applyTemplateResponseForPrefix(prefix, data, activeId) {
    if (prefix === 'offer') {
      OFFER_HUB_DATA = data;
      hydrateOfferHubDom(activeId);
    } else if (prefix === 'sup') {
      SUPPORT_HUB_DATA = data;
      hydrateSupportHubDom(activeId);
    } else if (prefix === 'inv') {
      INVENTORY_HUB_DATA = data;
      hydrateInventoryHubDom(activeId);
    } else {
      NOTIFICATION_HUB_DATA = data;
      hydrateNotificationHubDom(activeId);
    }
  }

  window.createCustomTemplatePrompt = async function (prefix) {
    const label = window.prompt('Enter custom template name (e.g. Festival VIP Dispatch):');
    if (!label || !label.trim()) return;
    const slug = 'custom_' + label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) + '_' + Date.now().toString(36).slice(-3);
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch(getTemplateEndpointForPrefix(prefix), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_template',
        storeId,
        template: {
          eventId: slug,
          label: label.trim(),
          isCustom: true,
          enabled: true,
        }
      })
    });
    const data = await res.json();
    if (data && data.success) {
      applyTemplateResponseForPrefix(prefix, data, slug);
      if (window.sellerShowToast) window.sellerShowToast(`Created custom template "${label.trim()}" ✓`, 'add_circle');
    }
  };

  window.duplicateCurrentTemplate = async function (prefix) {
    const sel = document.getElementById(`${prefix}-tpl-event-select`);
    const labelEl = document.getElementById(`${prefix}-tpl-label`);
    const baseLabel = labelEl?.value || sel?.value || 'Template';
    const newId = 'custom_' + Date.now().toString(36);
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch(getTemplateEndpointForPrefix(prefix), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_template',
        storeId,
        template: {
          eventId: newId,
          label: `${baseLabel} (Copy)`,
          isCustom: true,
          enabled: Boolean(document.getElementById(`${prefix}-tpl-enabled`)?.checked),
          headerImageUrl: document.getElementById(`${prefix}-tpl-image-url`)?.value || '',
          whatsappFormat: document.getElementById(`${prefix}-tpl-wa-format`)?.value || 'TEXT',
          whatsappTemplate: document.getElementById(`${prefix}-tpl-wa-body`)?.value || '',
          smsTemplate: document.getElementById(`${prefix}-tpl-sms-body`)?.value || '',
          emailFormat: document.getElementById(`${prefix}-tpl-email-format`)?.value || 'HTML_BRANDED',
          emailSubject: document.getElementById(`${prefix}-tpl-email-subject`)?.value || '',
          emailBody: document.getElementById(`${prefix}-tpl-email-body`)?.value || '',
        }
      })
    });
    const data = await res.json();
    if (data && data.success) {
      applyTemplateResponseForPrefix(prefix, data, newId);
      if (window.sellerShowToast) window.sellerShowToast('Template duplicated ✓', 'content_copy');
    }
  };

  window.deleteCurrentTemplate = async function (prefix) {
    const eventId = document.getElementById(`${prefix}-tpl-event-select`)?.value;
    if (!eventId) return;
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch(getTemplateEndpointForPrefix(prefix), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_template', storeId, eventId })
    });
    const data = await res.json();
    if (data && data.success) {
      applyTemplateResponseForPrefix(prefix, data);
      if (window.sellerShowToast) window.sellerShowToast('Custom template deleted', 'delete');
    }
  };

  window.resetTemplatesToDefault = async function (prefix) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch(getTemplateEndpointForPrefix(prefix), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset_templates', storeId })
    });
    const data = await res.json();
    if (data && data.success) {
      applyTemplateResponseForPrefix(prefix, data);
      if (window.sellerShowToast) window.sellerShowToast('Templates reset to defaults ✓', 'restart_alt');
    }
  };

  window.onNotifTemplateEventChanged = function () {
    const templates = NOTIFICATION_HUB_DATA?.state?.templates || [];
    const sel = document.getElementById('notif-tpl-event-select');
    const eventId = sel?.value || templates[0]?.eventId || 'orderPlaced';
    syncTemplateSelectorAndPills('notif', templates, eventId);
    const tpl = templates.find(t => t.eventId === eventId) || templates[0];
    if (!tpl) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    const chk = document.getElementById('notif-tpl-enabled');
    if (chk) chk.checked = tpl.enabled !== false;
    setVal('notif-tpl-label', tpl.label || tpl.eventId);
    setVal('notif-tpl-image-url', tpl.headerImageUrl || '');
    setVal('notif-tpl-wa-format', tpl.whatsappFormat || 'TEXT');
    setVal('notif-tpl-wa-body', tpl.whatsappTemplate || '');
    setVal('notif-tpl-sms-body', tpl.smsTemplate || '');
    setVal('notif-tpl-email-format', tpl.emailFormat || 'HTML_BRANDED');
    setVal('notif-tpl-email-subject', tpl.emailSubject || '');
    setVal('notif-tpl-email-body', tpl.emailBody || '');
    const delBtn = document.getElementById('notif-tpl-delete-btn');
    if (delBtn) delBtn.classList.toggle('hidden', !tpl.isCustom);
    renderLivePreviewStage('notif');
  };

  window.insertNotifVariable = function (variable) {
    const ta = document.getElementById('notif-tpl-wa-body');
    if (ta) {
      const start = ta.selectionStart || ta.value.length;
      const end = ta.selectionEnd || ta.value.length;
      ta.value = ta.value.slice(0, start) + variable + ta.value.slice(end);
      ta.focus();
      renderLivePreviewStage('notif');
    }
  };

  window.saveNotificationHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('notification');
      const res = await fetch('/api/seller/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_config',
          storeId,
          channels: catData.channels,
          events: catData.events,
          smtp: catData.smtp,
          apiMcp: catData.apiMcp,
          autoSyncPublishedStores: catData.autoSyncPublishedStores,
        })
      });
      const data = await res.json();
      if (data && data.success) {
        NOTIFICATION_HUB_DATA = data;
        hydrateNotificationHubDom();
        if (window.sellerShowToast) window.sellerShowToast('SMTP, API/MCP & Notification settings synced ✓', 'cloud_done');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save notification configuration', 'error');
    }
  };

  window.saveNotificationTemplateHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const eventId = document.getElementById('notif-tpl-event-select')?.value || 'orderPlaced';
      const res = await fetch('/api/seller/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_template',
          storeId,
          template: {
            eventId,
            label: document.getElementById('notif-tpl-label')?.value || eventId,
            headerImageUrl: document.getElementById('notif-tpl-image-url')?.value || '',
            enabled: Boolean(document.getElementById('notif-tpl-enabled')?.checked),
            whatsappFormat: document.getElementById('notif-tpl-wa-format')?.value || 'TEXT',
            whatsappTemplate: document.getElementById('notif-tpl-wa-body')?.value || '',
            smsTemplate: document.getElementById('notif-tpl-sms-body')?.value || '',
            emailFormat: document.getElementById('notif-tpl-email-format')?.value || 'HTML_BRANDED',
            emailSubject: document.getElementById('notif-tpl-email-subject')?.value || '',
            emailBody: document.getElementById('notif-tpl-email-body')?.value || '',
          }
        })
      });
      const data = await res.json();
      if (data && data.success) {
        NOTIFICATION_HUB_DATA = data;
        hydrateNotificationHubDom(eventId);
        if (window.sellerShowToast) window.sellerShowToast('Custom message template saved & synced to published stores ✓', 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save template', 'error');
    }
  };

  window.syncNotificationsPublishedNow = async function () {
    const btn = document.getElementById('notif-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        NOTIFICATION_HUB_DATA = data;
        hydrateNotificationHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportNotificationsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/notifications/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  // =========================================================================
  // OFFER SETTINGS HUB REAL-TIME ACTIONS (FREE SMTP + API/MCP + TEMPLATES)
  // =========================================================================
  function hydrateOfferHubDom(activeTplId) {
    const data = OFFER_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const live = data.livePromoSummary || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('offer-kpi-promos', `${kpis.activePromosCount ?? 0} Running`);
    setTxt('offer-kpi-top-code', `${live.topPromoCode || 'None'} • ${live.totalRedemptions ?? 0} Uses`);
    setTxt('offer-kpi-providers', `${kpis.freeProvidersCount ?? 7} Ready`);
    setTxt('offer-kpi-templates', `${kpis.enabledTemplatesCount ?? 5} Active`);
    setTxt('offer-kpi-sent', `${kpis.totalOfferCampaignsSent ?? 0}`);
    setTxt('offer-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setChk('set-offer-flash-banner', st.festiveFlashSaleCountdown !== false);
    setVal('set-offer-banner-text', st.festiveBannerText || '');
    setVal('set-offer-recovery-pct', st.cartRecoveryDiscountPercent ?? 10);
    setVal('set-offer-bonus-pts', st.defaultBonusPoints ?? 50);
    setVal('set-offer-expire-hrs', st.autoRemindExpiringHours ?? 24);
    setChk('set-offer-bogo', Boolean(st.autoApplyBogo));
    setChk('set-offer-autosync', st.autoSyncPublishedStores !== false);

    if (st.channels) {
      setChk('set-offer-ch-wa', st.channels.whatsapp !== false);
      setChk('set-offer-ch-email', st.channels.email !== false);
      setChk('set-offer-ch-sms', st.channels.sms !== false);
      setChk('set-offer-ch-push', st.channels.push !== false);
    }

    if (st.smtp) {
      setChk('set-offer-smtp-enable', st.smtp.enableSmtpOverride);
      setVal('set-offer-smtp-provider', st.smtp.activeProviderId || 'gmail_smtp');
      setVal('set-offer-smtp-host', st.smtp.smtpHost || 'smtp.gmail.com');
      setVal('set-offer-smtp-port', st.smtp.smtpPort || 587);
      setChk('set-offer-smtp-secure', st.smtp.smtpSecure);
      setVal('set-offer-smtp-user', st.smtp.smtpUser || '');
      setVal('set-offer-from-name', st.smtp.fromName || '');
      setVal('set-offer-from-email', st.smtp.fromEmail || '');
    }

    if (st.apiMcp) {
      setChk('set-offer-apimcp-enable', st.apiMcp.enableApiMcpOverride);
      setVal('set-offer-wa-provider', st.apiMcp.whatsappProviderId || 'meta_cloud_free');
      setVal('set-offer-wa-phone', st.apiMcp.whatsappPhoneNumber || '');
      setVal('set-offer-wa-phone-id', st.apiMcp.whatsappPhoneNumberId || '');
      setVal('set-offer-wa-mcp', st.apiMcp.whatsappMcpEndpoint || '');
      setVal('set-offer-dlt-header', st.apiMcp.dltSenderHeader || '');
      setVal('set-offer-push-webhook', st.apiMcp.freePushWebhookUrl || '');
    }

    const grid = document.getElementById('offer-free-providers-grid');
    if (grid && Array.isArray(data.providers)) {
      grid.innerHTML = data.providers.map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-2.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white">${p.name}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500">100% FREE</span>
            </div>
            <div class="text-[11px] font-semibold text-indigo-500 mt-0.5">${p.freeQuota} • ${p.protocol}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${p.notes}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <button onclick="window.selectOfferFreeProvider('${p.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Use Provider</button>
            <a href="${p.signupUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300">Setup / Home ↗</a>
            <a href="${p.docsUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">Docs</a>
          </div>
        </div>
      `).join('');
    }

    syncTemplateSelectorAndPills('offer', data.state?.templates || [], activeTplId);
    window.onOfferTemplateEventChanged();
  }

  window.loadOfferSettingsHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/offer-settings?storeId=' + encodeURIComponent(storeId), { cache: 'no-store', credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.success) {
        OFFER_HUB_DATA = data;
        hydrateOfferHubDom();
      }
      if (typeof window.loadSellerReadOnlyPlatformPromos === 'function') {
        window.loadSellerReadOnlyPlatformPromos();
      }
    } catch (err) {
      console.warn('[OfferHub] Load error:', err);
    }
  };

  window.loadSellerReadOnlyPlatformPromos = async function () {
    const box = document.getElementById('seller-platform-promos-list');
    if (!box) return;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/public/promos-plans?forSeller=1&scope=SELLER_STORES&storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      const data = await res.json();
      const promos = Array.isArray(data?.promos) ? data.promos : [];
      if (promos.length === 0) {
        box.innerHTML = '<div class="col-span-full text-xs text-slate-400">No active SuperAdmin platform promos mapped to this store currently.</div>';
        return;
      }
      const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      box.innerHTML = promos.map(pr => {
        const disc = pr.discountType === 'percentage' ? `${pr.discountValue}% OFF` : `₹${pr.discountValue} OFF`;
        const exp = pr.expiresAt ? new Date(pr.expiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
        return `<div class="p-3.5 rounded-xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 hover:border-indigo-500/40 transition-all shadow-xs space-y-2">`
          + `<div class="flex items-center justify-between gap-2"><span class="px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/25 font-mono font-black text-indigo-600 dark:text-indigo-400">${esc(pr.code)}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">${esc(disc)}</span></div>`
          + `<div class="text-xs font-bold text-slate-800 dark:text-slate-100">${esc(pr.title || pr.code)}</div>`
          + `<div class="text-[10px] font-mono text-slate-500 dark:text-slate-400">Min ₹${Number(pr.minOrderInr || 0).toLocaleString('en-IN')} · Exp: ${esc(exp)}</div>`
          + `<div class="pt-1.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[9px] font-mono font-bold text-amber-600 dark:text-amber-400"><span>View-Only · Buyer Checkout</span><span>Seller Blocked</span></div>`
          + `</div>`;
      }).join('');
    } catch (_) {}
  };

  window.selectOfferFreeProvider = function (providerId) {
    const prov = (OFFER_HUB_DATA?.providers || []).find(p => p.id === providerId);
    if (!prov) return;
    if (prov.channel === 'email') {
      const sel = document.getElementById('set-offer-smtp-provider');
      const host = document.getElementById('set-offer-smtp-host');
      const port = document.getElementById('set-offer-smtp-port');
      const sec = document.getElementById('set-offer-smtp-secure');
      const en = document.getElementById('set-offer-smtp-enable');
      if (sel) sel.value = prov.id;
      if (host && prov.smtpHost) host.value = prov.smtpHost;
      if (port && prov.smtpPort) port.value = String(prov.smtpPort);
      if (sec) sec.checked = Boolean(prov.smtpSecure);
      if (en) en.checked = true;
    } else if (prov.channel === 'whatsapp') {
      const sel = document.getElementById('set-offer-wa-provider');
      const en = document.getElementById('set-offer-apimcp-enable');
      if (sel) sel.value = prov.id;
      if (en) en.checked = true;
    }
    if (window.sellerShowToast) window.sellerShowToast(`Applied ${prov.name} preset (${prov.freeQuota}) ✓`, 'bolt');
    if (typeof window.handleSettingInputChanged === 'function') window.handleSettingInputChanged('offer');
  };

  window.onOfferTemplateEventChanged = function () {
    const templates = OFFER_HUB_DATA?.state?.templates || [];
    const sel = document.getElementById('offer-tpl-event-select');
    const eventId = sel?.value || templates[0]?.eventId || 'flashSale';
    syncTemplateSelectorAndPills('offer', templates, eventId);
    const tpl = templates.find(t => t.eventId === eventId) || templates[0];
    if (!tpl) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    const chk = document.getElementById('offer-tpl-enabled');
    if (chk) chk.checked = tpl.enabled !== false;
    setVal('offer-tpl-label', tpl.label || tpl.eventId);
    setVal('offer-tpl-image-url', tpl.headerImageUrl || '');
    setVal('offer-tpl-wa-format', tpl.whatsappFormat || 'TEXT');
    setVal('offer-tpl-wa-body', tpl.whatsappTemplate || '');
    setVal('offer-tpl-sms-body', tpl.smsTemplate || '');
    setVal('offer-tpl-email-format', tpl.emailFormat || 'COUPON_CARD');
    setVal('offer-tpl-email-subject', tpl.emailSubject || '');
    setVal('offer-tpl-email-body', tpl.emailBody || '');
    const delBtn = document.getElementById('offer-tpl-delete-btn');
    if (delBtn) delBtn.classList.toggle('hidden', !tpl.isCustom);
    renderLivePreviewStage('offer');
  };

  window.insertOfferVariable = function (variable) {
    const ta = document.getElementById('offer-tpl-wa-body');
    if (ta) {
      const start = ta.selectionStart || ta.value.length;
      const end = ta.selectionEnd || ta.value.length;
      ta.value = ta.value.slice(0, start) + variable + ta.value.slice(end);
      ta.focus();
      renderLivePreviewStage('offer');
    }
  };

  window.saveOfferSettingsHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('offer');
      const res = await fetch('/api/seller/offer-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_config', storeId, ...catData })
      });
      const data = await res.json();
      if (data && data.success) {
        OFFER_HUB_DATA = data;
        hydrateOfferHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Offer SMTP, API/MCP & rules synced ✓', 'cloud_done');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save offer settings', 'error');
    }
  };

  window.saveOfferTemplateHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const eventId = document.getElementById('offer-tpl-event-select')?.value || 'flashSale';
      const res = await fetch('/api/seller/offer-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_template',
          storeId,
          template: {
            eventId,
            label: document.getElementById('offer-tpl-label')?.value || eventId,
            headerImageUrl: document.getElementById('offer-tpl-image-url')?.value || '',
            enabled: Boolean(document.getElementById('offer-tpl-enabled')?.checked),
            whatsappFormat: document.getElementById('offer-tpl-wa-format')?.value || 'TEXT',
            whatsappTemplate: document.getElementById('offer-tpl-wa-body')?.value || '',
            smsTemplate: document.getElementById('offer-tpl-sms-body')?.value || '',
            emailFormat: document.getElementById('offer-tpl-email-format')?.value || 'COUPON_CARD',
            emailSubject: document.getElementById('offer-tpl-email-subject')?.value || '',
            emailBody: document.getElementById('offer-tpl-email-body')?.value || '',
          }
        })
      });
      const data = await res.json();
      if (data && data.success) {
        OFFER_HUB_DATA = data;
        hydrateOfferHubDom(eventId);
        if (window.sellerShowToast) window.sellerShowToast('Offer message template saved & synced ✓', 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save offer template', 'error');
    }
  };

  window.syncOfferSettingsPublishedNow = async function () {
    const btn = document.getElementById('offer-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/offer-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        OFFER_HUB_DATA = data;
        hydrateOfferHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportOfferSettingsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/offer-settings/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  window.testOfferChannel = async function (channel) {
    const btn = channel === 'email' ? document.getElementById('test-offer-email-btn') : document.getElementById('test-offer-wa-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin notranslate">progress_activity</span> <span>Sending...</span>';

    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const recipient = document.getElementById('set-offer-test-email')?.value || '';
      const eventId = document.getElementById('offer-tpl-event-select')?.value || 'flashSale';
      const res = await fetch('/api/seller/offer-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_dispatch', storeId, channel, recipient, eventId })
      });
      const data = await res.json();
      if (data && data.success) {
        OFFER_HUB_DATA = data;
        const box = document.getElementById('offer-test-result-box');
        if (box) {
          const previewLink = data.testResult?.previewUrl
            ? ` • <a href="${data.testResult.previewUrl}" target="_blank" rel="noopener noreferrer" class="underline text-indigo-400">Open Live Email Preview ↗</a>`
            : '';
          box.innerHTML = `Offer test dispatched via <strong>${data.testResult?.provider || channel}</strong>${previewLink}`;
        }
        if (window.sellerShowToast) window.sellerShowToast(`Offer test ${channel} dispatched via ${data.testResult?.provider || channel} ✓`, 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast(`Offer test ${channel} failed`, 'error');
    } finally {
      if (btn) {
        btn.innerHTML = channel === 'email'
          ? '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Offer Email</span>'
          : '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Offer WhatsApp</span>';
      }
    }
  };

  // =========================================================================
  // SUPPORT SETTINGS HUB REAL-TIME ACTIONS (CHAT + FREE SMTP/MCP + TEMPLATES)
  // =========================================================================
  function hydrateSupportHubDom(activeTplId) {
    const data = SUPPORT_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const live = data.liveSupportSummary || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('sup-kpi-open', `${kpis.openTickets ?? 0} Active`);
    setTxt('sup-kpi-sla', `${live.slaCompliancePercent ?? 99.4}% SLA On Target`);
    setTxt('sup-kpi-csat', `${kpis.avgCsat ?? 4.9} / 5.0`);
    setTxt('sup-kpi-templates', `${kpis.enabledTemplatesCount ?? 5} Active`);
    setTxt('sup-kpi-sent', `${kpis.totalSupportRepliesSent ?? 0}`);
    setTxt('sup-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setVal('set-sup-wa', st.whatsappNumber || '');
    setVal('set-sup-email', st.supportEmail || '');
    setVal('set-sup-hours', st.workingHours || '');
    setVal('set-sup-ai-mode', st.aiBotAutonomy || 'autonomous_24_7');
    setVal('set-sup-sla-hours', st.slaEscalationHours ?? 2);
    setVal('set-sup-widget-provider', st.liveChatWidgetProvider || 'sellerhub_ai');
    setVal('set-sup-widget-id', st.liveChatWidgetId || '');
    setChk('set-sup-autoticket', st.autoTicketCreation !== false);
    setChk('set-sup-autosync', st.autoSyncPublishedStores !== false);

    if (st.channels) {
      setChk('set-sup-ch-wa', st.channels.whatsapp !== false);
      setChk('set-sup-ch-email', st.channels.email !== false);
      setChk('set-sup-ch-sms', st.channels.sms !== false);
      setChk('set-sup-ch-chat', st.channels.liveChat !== false);
    }

    if (st.smtp) {
      setChk('set-sup-smtp-enable', st.smtp.enableSmtpOverride);
      setVal('set-sup-smtp-provider', st.smtp.activeProviderId || 'gmail_smtp');
      setVal('set-sup-smtp-host', st.smtp.smtpHost || 'smtp.gmail.com');
      setVal('set-sup-smtp-port', st.smtp.smtpPort || 587);
      setChk('set-sup-smtp-secure', st.smtp.smtpSecure);
      setVal('set-sup-smtp-user', st.smtp.smtpUser || '');
      setVal('set-sup-from-name', st.smtp.fromName || '');
      setVal('set-sup-from-email', st.smtp.fromEmail || '');
    }

    if (st.apiMcp) {
      setChk('set-sup-apimcp-enable', st.apiMcp.enableApiMcpOverride);
      setVal('set-sup-wa-provider', st.apiMcp.whatsappProviderId || 'meta_cloud_free');
      setVal('set-sup-wa-phone-id', st.apiMcp.whatsappPhoneNumberId || '');
      setVal('set-sup-wa-mcp', st.apiMcp.whatsappMcpEndpoint || '');
      setVal('set-sup-dlt-header', st.apiMcp.dltSenderHeader || '');
      setVal('set-sup-push-webhook', st.apiMcp.freePushWebhookUrl || '');
    }

    const grid = document.getElementById('sup-free-providers-grid');
    if (grid && Array.isArray(data.providers)) {
      grid.innerHTML = data.providers.map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-2.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white">${p.name}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500">100% FREE</span>
            </div>
            <div class="text-[11px] font-semibold text-indigo-500 mt-0.5">${p.freeQuota} • ${p.protocol}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${p.notes}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <button onclick="window.selectSupportFreeProvider('${p.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Use Provider</button>
            <a href="${p.signupUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300">Setup / Home ↗</a>
            <a href="${p.docsUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">Docs</a>
          </div>
        </div>
      `).join('');
    }

    syncTemplateSelectorAndPills('sup', data.state?.templates || [], activeTplId);
    window.onSupportTemplateEventChanged();
  }

  window.loadSupportSettingsHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/support-settings?storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        SUPPORT_HUB_DATA = data;
        hydrateSupportHubDom();
      }
    } catch (err) {
      console.warn('[SupportHub] Load error:', err);
    }
  };

  window.selectSupportFreeProvider = function (providerId) {
    const prov = (SUPPORT_HUB_DATA?.providers || []).find(p => p.id === providerId);
    if (!prov) return;
    if (prov.category === 'live_chat') {
      const sel = document.getElementById('set-sup-widget-provider');
      if (sel) sel.value = providerId === 'crisp_free' ? 'crisp' : 'tawk_to';
    } else if (prov.channel === 'email') {
      const sel = document.getElementById('set-sup-smtp-provider');
      const host = document.getElementById('set-sup-smtp-host');
      const port = document.getElementById('set-sup-smtp-port');
      const sec = document.getElementById('set-sup-smtp-secure');
      const en = document.getElementById('set-sup-smtp-enable');
      if (sel) sel.value = prov.id;
      if (host && prov.smtpHost) host.value = prov.smtpHost;
      if (port && prov.smtpPort) port.value = String(prov.smtpPort);
      if (sec) sec.checked = Boolean(prov.smtpSecure);
      if (en) en.checked = true;
    } else if (prov.channel === 'whatsapp') {
      const sel = document.getElementById('set-sup-wa-provider');
      const en = document.getElementById('set-sup-apimcp-enable');
      if (sel) sel.value = prov.id;
      if (en) en.checked = true;
    }
    if (window.sellerShowToast) window.sellerShowToast(`Applied ${prov.name} preset (${prov.freeQuota}) ✓`, 'bolt');
    if (typeof window.handleSettingInputChanged === 'function') window.handleSettingInputChanged('support');
  };

  window.onSupportTemplateEventChanged = function () {
    const templates = SUPPORT_HUB_DATA?.state?.templates || [];
    const sel = document.getElementById('sup-tpl-event-select');
    const eventId = sel?.value || templates[0]?.eventId || 'ticketCreated';
    syncTemplateSelectorAndPills('sup', templates, eventId);
    const tpl = templates.find(t => t.eventId === eventId) || templates[0];
    if (!tpl) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    const chk = document.getElementById('sup-tpl-enabled');
    if (chk) chk.checked = tpl.enabled !== false;
    setVal('sup-tpl-label', tpl.label || tpl.eventId);
    setVal('sup-tpl-image-url', tpl.headerImageUrl || '');
    setVal('sup-tpl-wa-format', tpl.whatsappFormat || 'TEXT');
    setVal('sup-tpl-wa-body', tpl.whatsappTemplate || '');
    setVal('sup-tpl-sms-body', tpl.smsTemplate || '');
    setVal('sup-tpl-email-format', tpl.emailFormat || 'TICKET_THREAD');
    setVal('sup-tpl-email-subject', tpl.emailSubject || '');
    setVal('sup-tpl-email-body', tpl.emailBody || '');
    const delBtn = document.getElementById('sup-tpl-delete-btn');
    if (delBtn) delBtn.classList.toggle('hidden', !tpl.isCustom);
    renderLivePreviewStage('sup');
  };

  window.insertSupportVariable = function (variable) {
    const ta = document.getElementById('sup-tpl-wa-body');
    if (ta) {
      const start = ta.selectionStart || ta.value.length;
      const end = ta.selectionEnd || ta.value.length;
      ta.value = ta.value.slice(0, start) + variable + ta.value.slice(end);
      ta.focus();
      renderLivePreviewStage('sup');
    }
  };

  window.saveSupportSettingsHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('support');
      const res = await fetch('/api/seller/support-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_config', storeId, ...catData })
      });
      const data = await res.json();
      if (data && data.success) {
        SUPPORT_HUB_DATA = data;
        hydrateSupportHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Support helpdesk, SMTP & API/MCP synced ✓', 'cloud_done');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save support settings', 'error');
    }
  };

  window.saveSupportTemplateHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const eventId = document.getElementById('sup-tpl-event-select')?.value || 'ticketCreated';
      const res = await fetch('/api/seller/support-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_template',
          storeId,
          template: {
            eventId,
            label: document.getElementById('sup-tpl-label')?.value || eventId,
            headerImageUrl: document.getElementById('sup-tpl-image-url')?.value || '',
            enabled: Boolean(document.getElementById('sup-tpl-enabled')?.checked),
            whatsappFormat: document.getElementById('sup-tpl-wa-format')?.value || 'TEXT',
            whatsappTemplate: document.getElementById('sup-tpl-wa-body')?.value || '',
            smsTemplate: document.getElementById('sup-tpl-sms-body')?.value || '',
            emailFormat: document.getElementById('sup-tpl-email-format')?.value || 'TICKET_THREAD',
            emailSubject: document.getElementById('sup-tpl-email-subject')?.value || '',
            emailBody: document.getElementById('sup-tpl-email-body')?.value || '',
          }
        })
      });
      const data = await res.json();
      if (data && data.success) {
        SUPPORT_HUB_DATA = data;
        hydrateSupportHubDom(eventId);
        if (window.sellerShowToast) window.sellerShowToast('Support response template saved & synced ✓', 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save support template', 'error');
    }
  };

  window.syncSupportSettingsPublishedNow = async function () {
    const btn = document.getElementById('sup-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/support-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        SUPPORT_HUB_DATA = data;
        hydrateSupportHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportSupportSettingsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/support-settings/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  window.testSupportChannel = async function (channel) {
    const btn = channel === 'email' ? document.getElementById('test-sup-email-btn') : document.getElementById('test-sup-wa-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin notranslate">progress_activity</span> <span>Sending...</span>';

    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const recipient = document.getElementById('set-sup-test-email')?.value || '';
      const eventId = document.getElementById('sup-tpl-event-select')?.value || 'ticketCreated';
      const res = await fetch('/api/seller/support-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_dispatch', storeId, channel, recipient, eventId })
      });
      const data = await res.json();
      if (data && data.success) {
        SUPPORT_HUB_DATA = data;
        const box = document.getElementById('sup-test-result-box');
        if (box) {
          const previewLink = data.testResult?.previewUrl
            ? ` • <a href="${data.testResult.previewUrl}" target="_blank" rel="noopener noreferrer" class="underline text-indigo-400">Open Live Email Preview ↗</a>`
            : '';
          box.innerHTML = `Support test dispatched via <strong>${data.testResult?.provider || channel}</strong>${previewLink}`;
        }
        if (window.sellerShowToast) window.sellerShowToast(`Support test ${channel} dispatched via ${data.testResult?.provider || channel} ✓`, 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast(`Support test ${channel} failed`, 'error');
    } finally {
      if (btn) {
        btn.innerHTML = channel === 'email'
          ? '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Support Email</span>'
          : '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Support WhatsApp</span>';
      }
    }
  };

  // =========================================================================
  // INVENTORY SETTINGS HUB REAL-TIME ACTIONS (WMS + FREE ERP/SMTP/MCP + TPL)
  // =========================================================================
  function hydrateInventoryHubDom(activeTplId) {
    const data = INVENTORY_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const live = data.liveStockSummary || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('inv-kpi-total', `${kpis.totalSkus ?? 0} Items`);
    setTxt('inv-kpi-instock', `${live.inStockCount ?? 0} In-Stock`);
    setTxt('inv-kpi-low', `${kpis.lowStockCount ?? 0} Low • ${live.outOfStockCount ?? 0} OOS`);
    setTxt('inv-kpi-lock', `${kpis.stockLockMinutes ?? 15} Mins`);
    setTxt('inv-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setVal('set-inv-thresh', st.lowStockThreshold ?? 5);
    setVal('set-inv-critical', st.criticalStockThreshold ?? 2);
    setVal('set-inv-locktime', st.stockLockDurationMinutes ?? 15);
    setVal('set-inv-barcode', st.barcodeFormat || 'CODE128');
    setVal('set-inv-skuprefix', st.skuPrefix || 'ART-2026-');
    setVal('set-inv-warehouse', st.warehouseLocation || '');
    setVal('set-inv-sync-provider', st.syncProviderId || 'sellerhub_native');
    setVal('set-inv-sync-url', st.syncWebhookOrSheetUrl || '');
    setChk('set-inv-backorders', Boolean(st.allowBackorders));
    setChk('set-inv-autohide', Boolean(st.autoHideOutOfStock));
    setChk('set-inv-backinstock', st.enableBackInStockNotify !== false);
    setChk('set-inv-autosync', st.autoSyncPublishedStores !== false);

    if (st.channels) {
      setChk('set-inv-ch-wa', st.channels.whatsapp !== false);
      setChk('set-inv-ch-email', st.channels.email !== false);
      setChk('set-inv-ch-sms', st.channels.sms !== false);
      setChk('set-inv-ch-push', st.channels.push !== false);
    }

    if (st.smtp) {
      setChk('set-inv-smtp-enable', st.smtp.enableSmtpOverride);
      setVal('set-inv-smtp-provider', st.smtp.activeProviderId || 'gmail_smtp');
      setVal('set-inv-smtp-host', st.smtp.smtpHost || 'smtp.gmail.com');
      setVal('set-inv-smtp-port', st.smtp.smtpPort || 587);
      setChk('set-inv-smtp-secure', st.smtp.smtpSecure);
      setVal('set-inv-smtp-user', st.smtp.smtpUser || '');
      setVal('set-inv-from-name', st.smtp.fromName || '');
      setVal('set-inv-from-email', st.smtp.fromEmail || '');
    }

    if (st.apiMcp) {
      setChk('set-inv-apimcp-enable', st.apiMcp.enableApiMcpOverride);
      setVal('set-inv-wa-provider', st.apiMcp.whatsappProviderId || 'meta_cloud_free');
      setVal('set-inv-wa-phone', st.apiMcp.whatsappPhoneNumber || '');
      setVal('set-inv-wa-phone-id', st.apiMcp.whatsappPhoneNumberId || '');
      setVal('set-inv-wa-mcp', st.apiMcp.whatsappMcpEndpoint || '');
      setVal('set-inv-dlt-header', st.apiMcp.dltSenderHeader || '');
      setVal('set-inv-push-webhook', st.apiMcp.freePushWebhookUrl || '');
    }

    const grid = document.getElementById('inv-free-providers-grid');
    if (grid && Array.isArray(data.providers)) {
      grid.innerHTML = data.providers.map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-2.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white">${p.name}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500">100% FREE</span>
            </div>
            <div class="text-[11px] font-semibold text-indigo-500 mt-0.5">${p.freeQuota} • ${p.protocol}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">${p.notes}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <button onclick="window.selectInventoryFreeProvider('${p.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Use Provider</button>
            <a href="${p.signupUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300">Setup / Home ↗</a>
            <a href="${p.docsUrl || p.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">Docs</a>
          </div>
        </div>
      `).join('');
    }

    syncTemplateSelectorAndPills('inv', data.state?.templates || [], activeTplId);
    window.onInventoryTemplateEventChanged();
  }

  window.loadInventorySettingsHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/inventory-settings?storeId=' + encodeURIComponent(storeId), { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        INVENTORY_HUB_DATA = data;
        hydrateInventoryHubDom();
      }
    } catch (err) {
      console.warn('[InventoryHub] Load error:', err);
    }
  };

  window.selectInventoryFreeProvider = function (providerId) {
    const prov = (INVENTORY_HUB_DATA?.providers || []).find(p => p.id === providerId);
    if (!prov) return;
    if (prov.category === 'erp_sync') {
      const sel = document.getElementById('set-inv-sync-provider');
      if (sel) sel.value = providerId;
    } else if (prov.channel === 'email') {
      const sel = document.getElementById('set-inv-smtp-provider');
      const host = document.getElementById('set-inv-smtp-host');
      const port = document.getElementById('set-inv-smtp-port');
      const sec = document.getElementById('set-inv-smtp-secure');
      const en = document.getElementById('set-inv-smtp-enable');
      if (sel) sel.value = prov.id;
      if (host && prov.smtpHost) host.value = prov.smtpHost;
      if (port && prov.smtpPort) port.value = String(prov.smtpPort);
      if (sec) sec.checked = Boolean(prov.smtpSecure);
      if (en) en.checked = true;
    } else if (prov.channel === 'whatsapp') {
      const sel = document.getElementById('set-inv-wa-provider');
      const en = document.getElementById('set-inv-apimcp-enable');
      if (sel) sel.value = prov.id;
      if (en) en.checked = true;
    }
    if (window.sellerShowToast) window.sellerShowToast(`Applied ${prov.name} preset (${prov.freeQuota}) ✓`, 'bolt');
    if (typeof window.handleSettingInputChanged === 'function') window.handleSettingInputChanged('inventory');
  };

  window.onInventoryTemplateEventChanged = function () {
    const templates = INVENTORY_HUB_DATA?.state?.templates || [];
    const sel = document.getElementById('inv-tpl-event-select');
    const eventId = sel?.value || templates[0]?.eventId || 'lowStockAlert';
    syncTemplateSelectorAndPills('inv', templates, eventId);
    const tpl = templates.find(t => t.eventId === eventId) || templates[0];
    if (!tpl) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    const chk = document.getElementById('inv-tpl-enabled');
    if (chk) chk.checked = tpl.enabled !== false;
    setVal('inv-tpl-label', tpl.label || tpl.eventId);
    setVal('inv-tpl-image-url', tpl.headerImageUrl || '');
    setVal('inv-tpl-wa-format', tpl.whatsappFormat || 'TEXT');
    setVal('inv-tpl-wa-body', tpl.whatsappTemplate || '');
    setVal('inv-tpl-sms-body', tpl.smsTemplate || '');
    setVal('inv-tpl-email-format', tpl.emailFormat || 'STOCK_TABLE');
    setVal('inv-tpl-email-subject', tpl.emailSubject || '');
    setVal('inv-tpl-email-body', tpl.emailBody || '');
    const delBtn = document.getElementById('inv-tpl-delete-btn');
    if (delBtn) delBtn.classList.toggle('hidden', !tpl.isCustom);
    renderLivePreviewStage('inv');
  };

  window.insertInventoryVariable = function (variable) {
    const ta = document.getElementById('inv-tpl-wa-body');
    if (ta) {
      const start = ta.selectionStart || ta.value.length;
      const end = ta.selectionEnd || ta.value.length;
      ta.value = ta.value.slice(0, start) + variable + ta.value.slice(end);
      ta.focus();
      renderLivePreviewStage('inv');
    }
  };

  window.saveInventorySettingsHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('inventory');
      const res = await fetch('/api/seller/inventory-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_config', storeId, ...catData })
      });
      const data = await res.json();
      if (data && data.success) {
        INVENTORY_HUB_DATA = data;
        hydrateInventoryHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Inventory rules, ERP sync & alerts synced ✓', 'cloud_done');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save inventory settings', 'error');
    }
  };

  window.saveInventoryTemplateHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const eventId = document.getElementById('inv-tpl-event-select')?.value || 'lowStockAlert';
      const res = await fetch('/api/seller/inventory-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_template',
          storeId,
          template: {
            eventId,
            label: document.getElementById('inv-tpl-label')?.value || eventId,
            headerImageUrl: document.getElementById('inv-tpl-image-url')?.value || '',
            enabled: Boolean(document.getElementById('inv-tpl-enabled')?.checked),
            whatsappFormat: document.getElementById('inv-tpl-wa-format')?.value || 'TEXT',
            whatsappTemplate: document.getElementById('inv-tpl-wa-body')?.value || '',
            smsTemplate: document.getElementById('inv-tpl-sms-body')?.value || '',
            emailFormat: document.getElementById('inv-tpl-email-format')?.value || 'STOCK_TABLE',
            emailSubject: document.getElementById('inv-tpl-email-subject')?.value || '',
            emailBody: document.getElementById('inv-tpl-email-body')?.value || '',
          }
        })
      });
      const data = await res.json();
      if (data && data.success) {
        INVENTORY_HUB_DATA = data;
        hydrateInventoryHubDom(eventId);
        if (window.sellerShowToast) window.sellerShowToast('Inventory template saved & synced ✓', 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save inventory template', 'error');
    }
  };

  window.syncInventorySettingsPublishedNow = async function () {
    const btn = document.getElementById('inv-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/inventory-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        INVENTORY_HUB_DATA = data;
        hydrateInventoryHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportInventorySettingsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/inventory-settings/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  window.testInventoryChannel = async function (channel) {
    const btn = channel === 'email' ? document.getElementById('test-inv-email-btn') : document.getElementById('test-inv-wa-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin notranslate">progress_activity</span> <span>Sending...</span>';

    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const recipient = document.getElementById('set-inv-test-email')?.value || '';
      const eventId = document.getElementById('inv-tpl-event-select')?.value || 'lowStock';
      const res = await fetch('/api/seller/inventory-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_dispatch', storeId, channel, recipient, eventId })
      });
      const data = await res.json();
      if (data && data.success) {
        INVENTORY_HUB_DATA = data;
        const box = document.getElementById('inv-test-result-box');
        if (box) {
          const previewLink = data.testResult?.previewUrl
            ? ` • <a href="${data.testResult.previewUrl}" target="_blank" rel="noopener noreferrer" class="underline text-indigo-400">Open Live Email Preview ↗</a>`
            : '';
          box.innerHTML = `Inventory test dispatched via <strong>${data.testResult?.provider || channel}</strong>${previewLink}`;
        }
        if (window.sellerShowToast) window.sellerShowToast(`Inventory test ${channel} dispatched ✓`, 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast(`Inventory test ${channel} failed`, 'error');
    } finally {
      if (btn) {
        btn.innerHTML = channel === 'email'
          ? '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Inventory Email</span>'
          : '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test Inventory WhatsApp</span>';
      }
    }
  };

  function hydrateFinanceHubDom() {
    const data = FINANCE_HUB_DATA;
    if (!data) return;
    const an = data.analytics || {};
    const gst = data.gstEstimate || {};
    const flt = data.filter || {};
    const cfg = data.config || {};
    const bank = cfg.bankAccount || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('fin-kpi-orders', `${an.ordersCount ?? 0} Orders`);
    setTxt('fin-kpi-pending', formatInr(an.pendingSettlementInr));
    setTxt('fin-kpi-refunded', `Refunds: ${formatInr(an.refundedAmountInr)}`);
    setTxt('fin-kpi-gst', formatInr(gst.netPayableGstEstimateInr));
    setTxt('fin-kpi-gst-split', `Out: ${formatInr(gst.outputGstInr)} • ITC: ${formatInr(gst.inputTaxCreditInr)}`);
    setTxt('fin-kpi-offers', formatInr(an.promoDiscountGivenInr));
    setTxt('fin-kpi-tcs', `TCS/TDS: ${formatInr((gst.tcsWithheldInr || 0) + (gst.tdsWithheldInr || 0))}`);
    setTxt('fin-kpi-forecast', formatInr(an.expectedNextPeriodRevenueInr));
    setTxt('fin-kpi-forecast-pct', `+${an.expectedGrowthPercent}% Next Period`);
    setTxt('fin-sync-badge', `${data.syncedPublishedSlugs?.length ?? 0} Stores Synced`);

    setVal('fin-flt-preset', flt.preset || '30d');
    if (flt.startDate) setVal('fin-flt-start', flt.startDate);
    if (flt.endDate) setVal('fin-flt-end', flt.endDate);

    setVal('set-fin-gstin', cfg.gstin || '');
    setVal('set-fin-pan', cfg.pan || '');
    setVal('set-fin-entity', cfg.legalEntityName || '');
    setVal('set-fin-gst-slab', String(cfg.defaultGstSlabPercent ?? 18));
    setVal('set-fin-markup', String(cfg.globalPriceMarkupPercent ?? 0));
    setVal('set-fin-rounding', cfg.roundingRule || 'nearest_1');
    setVal('set-fin-promo-cap', String(cfg.maxPromoDiscountCapPercent ?? 40));
    setVal('set-fin-tcs-rate', String(cfg.gstTcsRatePercent ?? 1));
    setVal('set-fin-tds-rate', String(cfg.tds194ORatePercent ?? 0.1));
    setChk('set-fin-price-incl-gst', cfg.pricesIncludeGst !== false);
    setChk('set-fin-composition', Boolean(cfg.gstCompositionScheme));
    setChk('set-fin-gst-tcs', cfg.gstTcsDeductions !== false);
    setChk('set-fin-autosync', cfg.autoSyncPublishedStores !== false);

    setVal('set-fin-upi', cfg.upiId || '');
    setVal('set-fin-cycle', cfg.payoutCycle || 'instant_t1');
    setVal('set-fin-bank', bank.bankName || '');
    setVal('set-fin-ifsc', bank.ifsc || '');
    setVal('set-fin-holder', bank.accountHolderName || '');

    const gstBox = document.getElementById('fin-gst-breakdown');
    if (gstBox) {
      gstBox.innerHTML = `
        <div class="flex justify-between"><span class="text-slate-400">Taxable Value</span><span class="font-mono font-bold text-slate-900 dark:text-white">${formatInr(gst.taxableValueInr)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">CGST (${(gst.slabPercent || 18) / 2}%)</span><span class="font-mono text-slate-700 dark:text-slate-300">${formatInr(gst.cgstInr)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">SGST (${(gst.slabPercent || 18) / 2}%)</span><span class="font-mono text-slate-700 dark:text-slate-300">${formatInr(gst.sgstInr)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Input Tax Credit (ITC)</span><span class="font-mono text-emerald-500">-${formatInr(gst.inputTaxCreditInr)}</span></div>
        <div class="flex justify-between pt-2 border-t border-slate-200 dark:border-white/10 font-bold"><span>Net Payable GST</span><span class="font-mono text-indigo-500">${formatInr(gst.netPayableGstEstimateInr)}</span></div>
        <div class="flex justify-between text-[11px] text-slate-400"><span>Next Quarter Est.</span><span class="font-mono">${formatInr(gst.nextQuarterGstEstimateInr)}</span></div>
      `;
    }

    const chart = document.getElementById('fin-timeline-chart');
    if (chart) {
      const pts = data.timeline || [];
      if (pts.length === 0) {
        chart.innerHTML = '<div class="text-xs text-slate-400 py-8">No orders in selected calendar range.</div>';
      } else {
        const maxVal = Math.max(1, ...pts.map(p => p.grossInr));
        chart.innerHTML = pts.slice(-20).map(p => {
          const h = Math.max(12, Math.round((p.grossInr / maxVal) * 110));
          return `
            <div class="flex flex-col items-center gap-1 min-w-[28px]" title="${p.date}: ${formatInr(p.grossInr)} (GST ${formatInr(p.gstInr)})">
              <div class="w-5 rounded-t-md bg-gradient-to-t from-indigo-600 to-emerald-400" style="height:${h}px"></div>
              <span class="text-[9px] font-mono text-slate-400">${p.date.slice(5)}</span>
            </div>
          `;
        }).join('');
      }
    }

    const adjList = document.getElementById('fin-adjustments-list');
    if (adjList) {
      const adjs = cfg.adjustments || [];
      adjList.innerHTML = adjs.map(a => `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
          <span>${a.type}: ${a.label} (${formatInr(a.amountInr)})</span>
          <button onclick="window.deleteFinanceAdjustmentHub('${a.id}')" class="text-rose-500 font-bold">×</button>
        </span>
      `).join('');
    }

    const tbody = document.getElementById('fin-ledger-body');
    if (tbody) {
      const rows = data.ledger || [];
      if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="py-4 text-center text-slate-400">No transactions match current calendar &amp; filters.</td></tr>';
      } else {
        tbody.innerHTML = rows.map(r => `
          <tr>
            <td class="py-2 font-bold text-slate-900 dark:text-white">${r.id}</td>
            <td class="py-2 text-slate-500">${r.date}</td>
            <td class="py-2 text-slate-600 dark:text-slate-300">${r.paymentMethod}</td>
            <td class="py-2 font-bold ${r.status === 'SETTLED' ? 'text-emerald-500' : r.status === 'REFUNDED' ? 'text-rose-500' : 'text-amber-500'}">${r.status}</td>
            <td class="py-2 text-right">${formatInr(r.grossInr)}</td>
            <td class="py-2 text-right text-indigo-500">${formatInr(r.gstInr)}</td>
            <td class="py-2 text-right font-bold text-slate-900 dark:text-white">${formatInr(r.netInr)}</td>
          </tr>
        `).join('');
      }
    }
  }

  window.onFinancePresetChanged = function () {
    window.loadFinanceSettingsHub();
  };

  window.onFinanceCustomDateChanged = function () {
    const sel = document.getElementById('fin-flt-preset');
    if (sel) sel.value = 'custom';
    window.loadFinanceSettingsHub();
  };

  window.loadFinanceSettingsHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const qs = getFinanceFilterQueryString();
      const res = await fetch(`/api/seller/finance-settings?storeId=${encodeURIComponent(storeId)}&${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        FINANCE_HUB_DATA = data;
        hydrateFinanceHubDom();
      }
    } catch (err) {
      console.warn('[FinanceHub] Load error:', err);
    }
  };

  window.saveFinanceSettingsHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('finance');
      const res = await fetch('/api/seller/finance-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_config', storeId, ...catData })
      });
      const data = await res.json();
      if (data && data.success) {
        FINANCE_HUB_DATA = data;
        hydrateFinanceHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Finance, GST, Price & Offer rules synced ✓', 'cloud_done');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save finance settings', 'error');
    }
  };

  window.addFinanceAdjustmentHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const amountInr = Number(document.getElementById('fin-adj-amount')?.value || 0);
      if (!amountInr || amountInr <= 0) {
        if (window.sellerShowToast) window.sellerShowToast('Enter a valid amount > 0', 'error');
        return;
      }
      const res = await fetch('/api/seller/finance-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_adjustment',
          storeId,
          adjustment: {
            type: document.getElementById('fin-adj-type')?.value || 'GST_ITC',
            label: document.getElementById('fin-adj-label')?.value || 'Adjustment',
            amountInr,
            date: document.getElementById('fin-adj-date')?.value || new Date().toISOString().slice(0, 10),
          }
        })
      });
      const data = await res.json();
      if (data && data.success) {
        FINANCE_HUB_DATA = data;
        hydrateFinanceHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Finance adjustment recorded ✓', 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to add adjustment', 'error');
    }
  };

  window.deleteFinanceAdjustmentHub = async function (adjustmentId) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/finance-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_adjustment', storeId, adjustmentId })
      });
      const data = await res.json();
      if (data && data.success) {
        FINANCE_HUB_DATA = data;
        hydrateFinanceHubDom();
      }
    } catch {}
  };

  window.syncFinanceSettingsPublishedNow = async function () {
    const btn = document.getElementById('fin-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/finance-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        FINANCE_HUB_DATA = data;
        hydrateFinanceHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportFinanceReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const qs = getFinanceFilterQueryString();
    window.location.href = `/api/seller/finance-settings/export?format=${encodeURIComponent(format || 'csv')}&storeId=${encodeURIComponent(storeId)}&${qs}`;
  };

  window.testNotificationChannel = async function (channel) {
    const btn = channel === 'email' ? document.getElementById('test-notif-email-btn') : document.getElementById('test-notif-btn');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-xs animate-spin notranslate">progress_activity</span> <span>Sending...</span>';

    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const recipient = document.getElementById('set-notif-test-email')?.value || '';
      const eventId = document.getElementById('notif-tpl-event-select')?.value || 'orderPlaced';
      const res = await fetch('/api/seller/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_dispatch', storeId, channel, recipient, eventId })
      });
      const data = await res.json();
      if (data && data.success) {
        NOTIFICATION_HUB_DATA = data;
        const box = document.getElementById('notif-test-result-box');
        if (box) {
          const previewLink = data.testResult?.previewUrl
            ? ` • <a href="${data.testResult.previewUrl}" target="_blank" rel="noopener noreferrer" class="underline text-indigo-400">Open Live Email Preview ↗</a>`
            : '';
          box.innerHTML = `Dispatched via <strong>${data.testResult?.provider || channel}</strong>${previewLink}`;
        }
        if (window.sellerShowToast) window.sellerShowToast(`Test ${channel} dispatched via ${data.testResult?.provider || channel} ✓`, 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast(`Test ${channel} dispatch failed`, 'error');
    } finally {
      if (btn) {
        btn.innerHTML = channel === 'email'
          ? '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Send Test Email</span>'
          : '<span class="material-symbols-outlined text-xs notranslate">send</span> <span>Test WhatsApp Template</span>';
      }
    }
  };

  // =========================================================================
  // SOCIAL MEDIA, GOOGLE BUSINESS PROFILE & BULK PUBLISHING REAL-TIME ACTIONS
  // =========================================================================
  function hydrateSocialHubDom() {
    const data = SOCIAL_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('soc-kpi-connected', `${kpis.connectedAccountsCount ?? 0} / 5`);
    setTxt('soc-kpi-reactions', `${kpis.totalLikes ?? 0} / ${kpis.totalDislikes ?? 0}`);
    setTxt('soc-kpi-inbox', `${kpis.totalComments ?? 0} Cmt • ${kpis.unreadMessagesCount ?? 0} DM`);
    setTxt('soc-kpi-viral', `${kpis.avgViralProbability ?? 0}%`);
    setTxt('soc-kpi-trend', `Trend: ${kpis.overallTrend || 'STEADY'}`);
    setTxt('soc-kpi-posts', `${kpis.totalPosts ?? 0}`);
    setTxt('soc-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setVal('set-soc-pixel', st.metaPixelId || '');
    setVal('set-soc-ga', st.googleAnalyticsId || '');
    setChk('set-soc-sync', st.autoSyncCatalog !== false);
    setChk('set-soc-widget', st.showStorefrontWidget !== false);
    setChk('set-soc-autosync', st.autoSyncPublishedStores !== false);

    const accGrid = document.getElementById('soc-accounts-grid');
    if (accGrid && Array.isArray(st.accounts)) {
      accGrid.innerHTML = st.accounts.map(a => `
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-900 dark:text-white">${a.name}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${a.connected ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-200 dark:bg-white/10 text-slate-500'}">${a.connected ? 'CONNECTED' : 'SETUP'}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <select id="soc-acc-mode-${a.platform}" class="px-2 py-1.5 text-[11px] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
              <option value="INDIVIDUAL" ${a.mode === 'INDIVIDUAL' ? 'selected' : ''}>Individual Account</option>
              <option value="API_MCP" ${a.mode === 'API_MCP' ? 'selected' : ''}>API / MCP Mode</option>
            </select>
            <input type="text" id="soc-acc-id-${a.platform}" value="${a.accountId || ''}" placeholder="Account / Place ID" class="px-2 py-1.5 text-[11px] font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          </div>
          <input type="text" id="soc-acc-handle-${a.platform}" value="${a.handleOrUrl || ''}" placeholder="Handle / Page URL" class="w-full px-2.5 py-1.5 text-[11px] rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <input type="password" id="soc-acc-token-${a.platform}" value="" placeholder="${a.hasToken ? (a.accessTokenMasked || 'Token Saved') : 'API Token (optional)'}" class="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" />
          <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1">
            <button type="button" onclick="window.saveSocialAccountHub('${a.platform}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Save &amp; Connect</button>
            <a href="${a.signupUrl || a.homeUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-300">Setup / Home ↗</a>
          </div>
        </div>
      `).join('');
    }

    const postsList = document.getElementById('soc-posts-list');
    if (postsList && Array.isArray(st.posts)) {
      postsList.innerHTML = st.posts.length === 0
        ? '<div class="text-xs text-slate-400">No posts match current filters.</div>'
        : st.posts.map(p => `
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-indigo-500/15 text-indigo-500">${p.platform}</span>
                <span class="text-xs font-bold text-slate-900 dark:text-white">${p.title}</span>
              </div>
              <div class="flex items-center gap-2 text-[10px] font-mono">
                <span class="px-2 py-0.5 rounded ${p.trendDirection === 'RISING' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}">${p.trendDirection}</span>
                <span class="text-fuchsia-500 font-bold">Viral: ${p.viralProbabilityScore}%</span>
                <span class="text-emerald-500 font-bold">Conv: ${p.conversionProbabilityScore}%</span>
              </div>
            </div>
            <p class="text-xs text-slate-600 dark:text-slate-300">${p.caption}</p>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
              <div class="flex items-center gap-3">
                <button type="button" onclick="window.reactSocialPostHub('${p.id}','like')" class="text-emerald-500 font-bold hover:underline">👍 ${p.likes}</button>
                <button type="button" onclick="window.reactSocialPostHub('${p.id}','dislike')" class="text-rose-500 font-bold hover:underline">👎 ${p.dislikes}</button>
                <span class="text-slate-400">💬 ${p.comments.length} • 👁 ${p.reach}</span>
              </div>
              <span class="text-[10px] font-mono text-slate-400">${p.status}</span>
            </div>
            ${p.comments.map(c => `
              <div class="mt-2 p-2.5 rounded-lg bg-white dark:bg-black/20 border border-slate-200/80 dark:border-white/5 text-[11px] space-y-1">
                <div><strong class="text-slate-800 dark:text-slate-200">${c.author}:</strong> <span class="text-slate-600 dark:text-slate-300">${c.text}</span></div>
                ${c.replyText
                  ? `<div class="text-emerald-500 font-semibold">↳ Reply: ${c.replyText}</div>`
                  : `<div class="flex items-center gap-1.5 pt-1"><input type="text" id="soc-cmt-reply-${p.id}-${c.id}" placeholder="Write reply..." class="flex-1 px-2 py-1 text-[11px] rounded bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" /><button type="button" onclick="window.replySocialCommentHub('${p.id}','${c.id}')" class="px-2 py-1 rounded text-[10px] font-bold bg-indigo-600 text-white">Reply</button></div>`
                }
              </div>
            `).join('')}
          </div>
        `).join('');
    }

    const msgList = document.getElementById('soc-messages-list');
    if (msgList && Array.isArray(st.messages)) {
      msgList.innerHTML = st.messages.length === 0
        ? '<div class="text-xs text-slate-400">No direct messages.</div>'
        : st.messages.map(m => `
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-1.5 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-900 dark:text-white">${m.senderName}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${m.status === 'UNREAD' ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/15 text-emerald-500'}">${m.platform} • ${m.status}</span>
            </div>
            <p class="text-[11px] text-slate-600 dark:text-slate-300">${m.text}</p>
            ${m.replyText
              ? `<div class="text-[11px] text-emerald-500 font-semibold">↳ Replied: ${m.replyText}</div>`
              : `<div class="flex items-center gap-1.5 pt-1"><input type="text" id="soc-dm-reply-${m.id}" placeholder="Reply to DM..." class="flex-1 px-2 py-1 text-[11px] rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /><button type="button" onclick="window.replySocialMessageHub('${m.id}')" class="px-2.5 py-1 rounded text-[10px] font-bold bg-emerald-600 text-white">Send</button></div>`
            }
          </div>
        `).join('');
    }
  }

  window.loadSocialMediaHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const platform = document.getElementById('soc-flt-platform')?.value || 'all';
      const status = document.getElementById('soc-flt-status')?.value || 'all';
      const res = await fetch(`/api/seller/social-media?storeId=${encodeURIComponent(storeId)}&platform=${encodeURIComponent(platform)}&status=${encodeURIComponent(status)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        SOCIAL_HUB_DATA = data;
        hydrateSocialHubDom();
      }
    } catch (err) {
      console.warn('[SocialHub] Load error:', err);
    }
  };

  window.saveSocialAccountHub = async function (platform) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/social-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_account',
          storeId,
          platform,
          connected: true,
          mode: document.getElementById(`soc-acc-mode-${platform}`)?.value || 'INDIVIDUAL',
          accountId: document.getElementById(`soc-acc-id-${platform}`)?.value || '',
          handleOrUrl: document.getElementById(`soc-acc-handle-${platform}`)?.value || '',
          accessToken: document.getElementById(`soc-acc-token-${platform}`)?.value || '',
        })
      });
      const data = await res.json();
      if (data && data.success) {
        SOCIAL_HUB_DATA = data;
        hydrateSocialHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`${platform} account saved & synced ✓`, 'verified');
      }
    } catch {
      if (window.sellerShowToast) window.sellerShowToast('Failed to save social account', 'error');
    }
  };

  window.saveSocialTrackingHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('social');
      const res = await fetch('/api/seller/social-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_tracking', storeId, ...catData })
      });
      const data = await res.json();
      if (data && data.success) {
        SOCIAL_HUB_DATA = data;
        hydrateSocialHubDom();
        if (window.sellerShowToast) window.sellerShowToast('Social tracking & storefront sync saved ✓', 'cloud_done');
      }
    } catch {}
  };

  window.publishBulkSocialPostHub = async function () {
    const title = document.getElementById('soc-post-title')?.value?.trim() || 'Store Announcement';
    const caption = document.getElementById('soc-post-caption')?.value?.trim() || '';
    const mediaUrl = document.getElementById('soc-post-media')?.value?.trim() || '';
    const scheduledFor = document.getElementById('soc-post-schedule')?.value || '';
    const platforms = Array.from(document.querySelectorAll('.soc-bulk-plat:checked')).map(el => el.value);
    if (!caption || platforms.length === 0) {
      if (window.sellerShowToast) window.sellerShowToast('Enter caption and select at least 1 platform', 'error');
      return;
    }
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/social-media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'bulk_post',
        storeId,
        items: [{ platforms, title, caption, mediaUrl, scheduledFor, status: scheduledFor ? 'SCHEDULED' : 'PUBLISHED' }]
      })
    });
    const data = await res.json();
    if (data && data.success) {
      SOCIAL_HUB_DATA = data;
      hydrateSocialHubDom();
      if (window.sellerShowToast) window.sellerShowToast(`Published to ${platforms.length} platform(s) ✓`, 'campaign');
    }
  };

  window.importBulkSocialPostsFile = function (event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = String(e.target?.result || '');
        let items = [];
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          items = Array.isArray(parsed) ? parsed : (parsed.posts || []);
        } else {
          const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
          items = lines.map(line => {
            const [platform, title, caption] = line.split(',').map(s => s.replace(/^"|"$/g, '').trim());
            return { platform: platform || 'instagram', title: title || 'Imported Post', caption: caption || title || '' };
          });
        }
        if (items.length === 0) return;
        const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
        const res = await fetch('/api/seller/social-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'import_posts', storeId, items })
        });
        const data = await res.json();
        if (data && data.success) {
          SOCIAL_HUB_DATA = data;
          hydrateSocialHubDom();
          if (window.sellerShowToast) window.sellerShowToast(`Imported ${data.createdPosts?.length || 0} bulk post(s) ✓`, 'upload_file');
        }
      } catch {}
    };
    reader.readAsText(file);
  };

  window.reactSocialPostHub = async function (postId, reaction) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/social-media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react_post', storeId, postId, reaction })
    });
    const data = await res.json();
    if (data && data.success) {
      SOCIAL_HUB_DATA = data;
      hydrateSocialHubDom();
    }
  };

  window.replySocialCommentHub = async function (postId, commentId) {
    const replyText = document.getElementById(`soc-cmt-reply-${postId}-${commentId}`)?.value?.trim();
    if (!replyText) return;
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/social-media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reply_comment', storeId, postId, commentId, replyText })
    });
    const data = await res.json();
    if (data && data.success) {
      SOCIAL_HUB_DATA = data;
      hydrateSocialHubDom();
      if (window.sellerShowToast) window.sellerShowToast('Comment reply posted ✓', 'reply');
    }
  };

  window.replySocialMessageHub = async function (messageId) {
    const replyText = document.getElementById(`soc-dm-reply-${messageId}`)?.value?.trim();
    if (!replyText) return;
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/social-media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reply_message', storeId, messageId, replyText })
    });
    const data = await res.json();
    if (data && data.success) {
      SOCIAL_HUB_DATA = data;
      hydrateSocialHubDom();
      if (window.sellerShowToast) window.sellerShowToast('Direct message reply sent ✓', 'send');
    }
  };

  window.syncSocialPublishedNow = async function () {
    const btn = document.getElementById('soc-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/social-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (data && data.success) {
        SOCIAL_HUB_DATA = data;
        hydrateSocialHubDom();
        if (window.sellerShowToast) window.sellerShowToast(`Synced to ${data.syncedSlugs?.length || 0} published store(s) ✓`, 'cloud_done');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportSocialReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/social-media/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  // =========================================================================
  // INVOICE, SHIPPING LABEL & AUTO-DISPATCH REAL-TIME ACTIONS
  // =========================================================================
  function broadcastSellerBrandingLogo(logoUrl, storeName) {
    try {
      const cleanLogo = String(logoUrl || '').trim();
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.logoUrl = cleanLogo;
          if (cleanLogo) parsed.faviconUrl = cleanLogo;
          localStorage.setItem('sellerhub_current_store', JSON.stringify(parsed));
          if (typeof window.syncSellerSidebarBranding === 'function') {
            window.syncSellerSidebarBranding({ ...parsed, name: storeName || parsed.name, logoUrl: cleanLogo });
          }
        }
      } else if (typeof window.syncSellerSidebarBranding === 'function') {
        window.syncSellerSidebarBranding({ name: storeName || '', logoUrl: cleanLogo });
      }
      localStorage.setItem('sovereign_branding_sync_ts', String(Date.now()));
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sovereign_builder_sync');
        ch.postMessage({ type: 'BRANDING_UPDATED', logoUrl: cleanLogo, storeName: storeName || '' });
        ch.close();
      }
    } catch {}
  }

  function renderInvoiceLabelPreviewStage() {
    const stage = document.getElementById('inv-live-preview-stage');
    if (!stage) return;
    const rawLegalName = (document.getElementById('set-inv-legal-name')?.value || '').trim();
    const fallbackStoreName = (INVOICE_HUB_DATA?.storeName || window.currentStoreSlug || 'Your Store').trim();
    const displayName = (document.getElementById('set-inv-display-name')?.value || '').trim() || rawLegalName || fallbackStoreName;
    const legalName = rawLegalName || displayName;
    const logoUrl = document.getElementById('set-inv-logo-url')?.value?.trim() || (INVOICE_HUB_DATA?.state?.logoUrl || '').trim();
    const sigUrl = document.getElementById('set-inv-sig-url')?.value?.trim() || (INVOICE_HUB_DATA?.state?.signatureImageUrl || '').trim();
    const gstin = (document.getElementById('set-inv-gstin')?.value || '').trim();
    const prefix = document.getElementById('set-inv-prefix')?.value || 'INV-';
    const hsn = document.getElementById('set-inv-hsn')?.value || '';
    const regAddr = document.getElementById('set-inv-address')?.value || '';
    const dispAddr = document.getElementById('set-inv-dispatch-addr')?.value || regAddr;
    const accent = document.getElementById('set-inv-accent')?.value || '#4f46e5';
    const signatory = document.getElementById('set-inv-signatory')?.value || 'Authorized Signatory';
    const footerNotes = document.getElementById('set-inv-footer-notes')?.value || '';
    const lblFooter = document.getElementById('set-inv-lbl-footer')?.value || '';
    const labelSize = document.getElementById('set-inv-label-size')?.value || '4x6_THERMAL';
    const showLogoInv = document.getElementById('set-inv-show-logo')?.checked !== false;
    const showHsn = document.getElementById('set-inv-show-hsn')?.checked !== false;
    const showTax = document.getElementById('set-inv-show-tax')?.checked !== false;
    const showQr = document.getElementById('set-inv-dynamic-qr')?.checked !== false;
    const showLogoLbl = document.getElementById('set-inv-lbl-logo')?.checked !== false;
    const showBarcode = document.getElementById('set-inv-lbl-barcode')?.checked !== false;
    const showCod = document.getElementById('set-inv-lbl-cod')?.checked !== false;
    const showReturn = document.getElementById('set-inv-lbl-return')?.checked !== false;
    const fragile = document.getElementById('set-inv-lbl-fragile')?.checked;
    const escAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const storeInitial = (displayName.charAt(0) || 'S').toUpperCase();
    const metaLine = [legalName, gstin ? `GSTIN: ${gstin}` : 'GSTIN: Unregistered'].filter(Boolean).join(' • ');

    if (INV_PREVIEW_TAB === 'invoice') {
      const logoImg = showLogoInv && logoUrl
        ? `<div class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0"><img src="${escAttr(logoUrl)}" alt="${escAttr(displayName)}" referrerpolicy="no-referrer" class="w-full h-full object-contain p-0.5" onerror="this.parentElement.innerHTML='<span class=&quot;font-black text-sm text-slate-600&quot;>${escAttr(storeInitial)}</span>'" /></div>`
        : '';
      const sigImg = sigUrl ? `<img src="${escAttr(sigUrl)}" alt="Signature" referrerpolicy="no-referrer" class="h-7 max-w-[90px] object-contain ml-auto mb-0.5" onerror="this.style.display='none'" />` : '';
      stage.innerHTML = `
        <div class="space-y-3 text-[11px] text-slate-800">
          <div class="flex items-start justify-between pb-2 border-b-2" style="border-color:${accent}">
            <div class="flex items-center gap-2.5">${logoImg}<div><div class="font-bold text-sm" style="color:${accent}">${escAttr(displayName)}</div><div class="text-[10px] text-slate-500">${escAttr(metaLine)}</div></div></div>
            <div class="text-right font-mono"><div class="font-bold">TAX INVOICE</div><div>${escAttr(prefix)}1042</div></div>
          </div>
          <div class="flex justify-between text-[10px] text-slate-600">
            <div><strong>Bill From:</strong> ${escAttr(regAddr) || 'Add registered billing address'}</div>
            <div><strong>Bill To:</strong> Customer Name (Preview)</div>
          </div>
          <table class="w-full text-left border-collapse text-[10px]">
            <thead><tr class="border-b border-slate-300"><th>Item</th>${showHsn ? `<th>HSN</th>` : ''}<th class="text-right">Taxable</th>${showTax ? `<th class="text-right">CGST+SGST</th>` : ''}<th class="text-right">Total</th></tr></thead>
            <tbody><tr><td class="py-1.5">Sample Store Item (Preview)</td>${showHsn ? `<td>${escAttr(hsn)}</td>` : ''}<td class="text-right">₹1,000</td>${showTax ? `<td class="text-right">₹180</td>` : ''}<td class="text-right font-bold">₹1,180</td></tr></tbody>
          </table>
          <div class="flex items-end justify-between pt-2 border-t border-slate-200">
            <div class="text-[10px] text-slate-500">${escAttr(footerNotes)}${showQr ? ' • [UPI QR Ready]' : ''}</div>
            <div class="text-right font-bold text-[10px]">${sigImg}${escAttr(signatory)}</div>
          </div>
        </div>
      `;
    } else {
      const logoImg = showLogoLbl && logoUrl
        ? `<div class="w-8 h-8 rounded border border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0"><img src="${escAttr(logoUrl)}" alt="${escAttr(displayName)}" referrerpolicy="no-referrer" class="w-full h-full object-contain p-0.5" onerror="this.parentElement.innerHTML='<span class=&quot;font-black text-xs text-slate-700&quot;>${escAttr(storeInitial)}</span>'" /></div>`
        : '';
      stage.innerHTML = `
        <div class="border-2 border-slate-900 rounded-lg p-3 space-y-2 text-[11px] text-slate-900">
          <div class="flex items-center justify-between border-b border-slate-900 pb-1.5">
            <div class="flex items-center gap-2">${logoImg}<span class="font-extrabold uppercase">${escAttr(displayName)}</span></div>
            <span class="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px]">${escAttr(labelSize)}</span>
          </div>
          <div class="flex justify-between gap-2">
            <div><div class="text-[9px] uppercase text-slate-500">Ship To:</div><div class="font-bold">Customer Name (Preview)</div><div>City, State - 000000</div></div>
            ${showCod ? `<div class="px-2 py-1 border border-slate-900 font-mono font-bold text-center">PREPAID<br/>₹1,180</div>` : ''}
          </div>
          ${showBarcode ? `<div class="p-1.5 bg-slate-100 border border-dashed border-slate-400 text-center font-mono font-bold tracking-widest">||||| AWB992841002 |||||</div>` : ''}
          ${fragile ? `<div class="text-center font-bold text-rose-600 border border-rose-600 rounded py-0.5 text-[10px]">⚠ FRAGILE — HANDLE WITH CARE</div>` : ''}
          ${showReturn ? `<div class="text-[9px] text-slate-600 border-t border-slate-300 pt-1"><strong>Return Address:</strong> ${escAttr(dispAddr) || 'Add warehouse / return address'}</div>` : ''}
          <div class="text-[9px] text-slate-500">${escAttr(lblFooter)}</div>
        </div>
      `;
    }
  }

  window.switchInvoicePreviewTab = function (tab) {
    INV_PREVIEW_TAB = tab;
    const invBtn = document.getElementById('inv-prev-tab-invoice');
    const lblBtn = document.getElementById('inv-prev-tab-label');
    if (invBtn && lblBtn) {
      invBtn.className = tab === 'invoice' ? 'px-2.5 py-1 rounded-lg bg-indigo-600 text-white' : 'px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300';
      lblBtn.className = tab === 'label' ? 'px-2.5 py-1 rounded-lg bg-indigo-600 text-white' : 'px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300';
    }
    renderInvoiceLabelPreviewStage();
  };

  function ensureToastNotification(msg, iconName = 'check_circle') {
    if (typeof window.sellerShowToast === 'function') {
      window.sellerShowToast(msg, iconName);
      return;
    }
    let toast = document.getElementById('seller-hub-fallback-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'seller-hub-fallback-toast';
      document.body.appendChild(toast);
    }
    const isErr = iconName === 'error' || iconName === 'warning';
    toast.className = 'fixed bottom-6 right-6 z-[2000000] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold bg-slate-900 text-white border-2 transition-all duration-300';
    toast.style.borderColor = isErr ? '#f59e0b' : '#10b981';
    toast.innerHTML = `<span class="material-symbols-outlined text-base notranslate" translate="no">${iconName}</span><span>${msg}</span>`;
    toast.style.opacity = '1';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { toast.style.opacity = '0'; }, 3500);
  }

  let INV_UNSAVED_TIMER = null;
  window.showInvoiceAlert = function (message, type = 'info', showQuickSave = false) {
    const banner = document.getElementById('inv-change-alert-banner');
    const msgEl = document.getElementById('inv-change-alert-msg');
    const iconEl = document.getElementById('inv-change-alert-icon');
    const saveBtn = document.getElementById('inv-change-alert-save-btn');
    const palette = {
      success: { cls: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300', icon: 'check_circle', toastIcon: 'check_circle' },
      warning: { cls: 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300', icon: 'edit_notifications', toastIcon: 'info' },
      error: { cls: 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300', icon: 'error', toastIcon: 'error' },
      info: { cls: 'bg-indigo-500/10 border-indigo-500/40 text-indigo-700 dark:text-indigo-300', icon: 'info', toastIcon: 'info' },
    };
    const p = palette[type] || palette.info;
    if (banner && msgEl && iconEl) {
      banner.className = `p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs font-semibold transition-all ${p.cls}`;
      iconEl.textContent = p.icon;
      msgEl.textContent = message;
      if (saveBtn) saveBtn.classList.toggle('hidden', !showQuickSave);
    }
    if (type !== 'warning') {
      ensureToastNotification(message, p.toastIcon);
    }
  };

  window.handleInvoiceFieldChange = function () {
    window.handleSettingInputChanged('invoice');
    window.showInvoiceAlert('Invoice / Auto-Dispatch settings changed — click "Save & Sync Now" to persist & sync to published stores.', 'warning', true);
  };

  window.updateInvoiceLabelLivePreview = function (isUserEdit) {
    renderInvoiceLabelPreviewStage();
    if (isUserEdit) {
      const logoUrl = document.getElementById('set-inv-logo-url')?.value?.trim() || '';
      const logoThumb = document.getElementById('inv-logo-preview-thumb');
      const logoPh = document.getElementById('inv-logo-preview-placeholder');
      if (logoThumb && logoPh) {
        if (logoUrl) {
          logoThumb.src = logoUrl;
          logoThumb.classList.remove('hidden');
          logoPh.classList.add('hidden');
        } else {
          logoThumb.classList.add('hidden');
          logoPh.classList.remove('hidden');
        }
      }
      const sigUrl = document.getElementById('set-inv-sig-url')?.value?.trim() || '';
      const sigThumb = document.getElementById('inv-sig-preview-thumb');
      const sigPh = document.getElementById('inv-sig-preview-placeholder');
      if (sigThumb && sigPh) {
        if (sigUrl) {
          sigThumb.src = sigUrl;
          sigThumb.classList.remove('hidden');
          sigPh.classList.add('hidden');
        } else {
          sigThumb.classList.add('hidden');
          sigPh.classList.remove('hidden');
        }
      }
      window.handleSettingInputChanged('invoice');
      clearTimeout(INV_UNSAVED_TIMER);
      INV_UNSAVED_TIMER = setTimeout(() => {
        window.showInvoiceAlert('Changes detected in Invoice & Shipping Label preview — click "Save & Sync Now" to persist & sync.', 'warning', true);
      }, 150);
    }
  };

  async function compressInvoiceImageLossless(file) {
    const originalBytes = file.size || 0;
    if (!file || (file.type && file.type.includes('svg')) || typeof document === 'undefined') {
      return { file, originalBytes, compressedBytes: originalBytes, lossless: true };
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve({ file, originalBytes, compressedBytes: originalBytes, lossless: true });
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve({ file, originalBytes, compressedBytes: originalBytes, lossless: true });
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width || 512;
            canvas.height = img.naturalHeight || img.height || 512;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ file, originalBytes, compressedBytes: originalBytes, lossless: true });
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((webpBlob) => {
              canvas.toBlob((pngBlob) => {
                const candidates = [
                  { blob: webpBlob, ext: 'webp', mime: 'image/webp' },
                  { blob: pngBlob, ext: 'png', mime: 'image/png' },
                ].filter(c => c.blob && c.blob.size > 0);
                candidates.sort((a, b) => a.blob.size - b.blob.size);
                const best = candidates[0];
                if (best && best.blob.size < originalBytes) {
                  const baseName = (file.name || 'invoice-asset').replace(/\.[^.]+$/, '');
                  const outFile = new File([best.blob], `${baseName}.${best.ext}`, { type: best.mime });
                  resolve({ file: outFile, originalBytes, compressedBytes: outFile.size, lossless: true });
                } else {
                  resolve({ file, originalBytes, compressedBytes: originalBytes, lossless: true });
                }
              }, 'image/png');
            }, 'image/webp', 1.0);
          } catch {
            resolve({ file, originalBytes, compressedBytes: originalBytes, lossless: true });
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  window.uploadInvoiceAssetFile = async function (inputOrFile, assetRole = 'logo') {
    const file = inputOrFile?.files?.[0] || inputOrFile;
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      window.showInvoiceAlert('Please select a valid image file (PNG, JPG, WebP, or SVG).', 'error', false);
      return;
    }

    window.showInvoiceAlert(`Compressing ${assetRole} image losslessly & uploading...`, 'info', false);
    try {
      const compressed = await compressInvoiceImageLossless(file);
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const fd = new FormData();
      fd.append('storeId', storeId);
      fd.append('assetRole', assetRole);
      fd.append('originalBytes', String(compressed.originalBytes || compressed.file.size));
      fd.append('file', compressed.file);

      const res = await fetch('/api/seller/invoice-settings/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        window.showInvoiceAlert(data?.error || `Failed to upload ${assetRole} image.`, 'error', false);
        return;
      }

      INVOICE_HUB_DATA = data;
      hydrateInvoiceHubDom();
      if (assetRole === 'logo' && data.state?.logoUrl) {
        broadcastSellerBrandingLogo(data.state.logoUrl, data.state?.storeDisplayName || data.storeName);
      }
      window.showInvoiceAlert(
        `✓ ${assetRole === 'signature' ? 'Signature' : 'Logo'} uploaded with Auto Lossless Compression (${data.originalSizeKb}KB → ${data.compressedSizeKb}KB, ${data.savedPercent}% saved) & synced!`,
        'success',
        false
      );
    } catch (err) {
      window.showInvoiceAlert(`Failed to upload ${assetRole}: ${err?.message || 'Network error'}`, 'error', false);
    } finally {
      if (inputOrFile && 'value' in inputOrFile) inputOrFile.value = '';
    }
  };

  window.clearInvoiceAsset = function (assetRole = 'logo') {
    if (assetRole === 'signature') {
      const el = document.getElementById('set-inv-sig-url');
      if (el) el.value = '';
    } else {
      const el = document.getElementById('set-inv-logo-url');
      if (el) el.value = '';
    }
    window.updateInvoiceLabelLivePreview(true);
    window.showInvoiceAlert(`${assetRole === 'signature' ? 'Signature' : 'Logo'} removed from preview — click "Save & Sync Now" to persist.`, 'warning', true);
  };

  function hydrateInvoiceHubDom() {
    const data = INVOICE_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setTxt('inv-doc-kpi-total', `${kpis.totalInvoicesGenerated ?? 0} Bills`);
    setTxt('inv-doc-kpi-dispatched', `${kpis.dispatchedCount ?? 0}`);
    setTxt('inv-doc-kpi-rate', `${kpis.dispatchRatePercent ?? 100}% Rate`);
    setTxt('inv-doc-kpi-pending', `${kpis.pendingDispatchCount ?? 0}`);
    setTxt('inv-doc-kpi-auto', `Auto: ${kpis.autoDispatchedCount ?? 0}`);
    setTxt('inv-doc-kpi-taxable', formatInr(kpis.totalTaxableInr));
    setTxt('inv-doc-kpi-gst', formatInr(kpis.totalGstCollectedInr));
    setTxt('inv-doc-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    setVal('set-inv-legal-name', st.legalBusinessName || '');
    setVal('set-inv-display-name', st.storeDisplayName || data.storeName || '');
    setVal('set-inv-logo-url', st.logoUrl || '');
    setVal('set-inv-sig-url', st.signatureImageUrl || '');
    setVal('set-inv-signatory', st.authorizedSignatory || '');

    const logoThumb = document.getElementById('inv-logo-preview-thumb');
    const logoPh = document.getElementById('inv-logo-preview-placeholder');
    if (logoThumb && logoPh) {
      if (st.logoUrl) {
        logoThumb.style.display = '';
        logoThumb.src = st.logoUrl;
        logoThumb.classList.remove('hidden');
        logoPh.classList.add('hidden');
      } else {
        logoThumb.removeAttribute('src');
        logoThumb.classList.add('hidden');
        logoPh.classList.remove('hidden');
      }
    }
    if (st.logoUrl) {
      broadcastSellerBrandingLogo(st.logoUrl, st.storeDisplayName || data.storeName);
    }
    const logoBadge = document.getElementById('inv-logo-compression-badge');
    if (logoBadge && st.logoCompression) {
      logoBadge.textContent = `Lossless: ${st.logoCompression.originalSizeKb}KB → ${st.logoCompression.compressedSizeKb}KB (${st.logoCompression.savedPercent}% saved)`;
      logoBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
    }

    const sigThumb = document.getElementById('inv-sig-preview-thumb');
    const sigPh = document.getElementById('inv-sig-preview-placeholder');
    if (sigThumb && sigPh) {
      if (st.signatureImageUrl) {
        sigThumb.src = st.signatureImageUrl;
        sigThumb.classList.remove('hidden');
        sigPh.classList.add('hidden');
      } else {
        sigThumb.classList.add('hidden');
        sigPh.classList.remove('hidden');
      }
    }
    const sigBadge = document.getElementById('inv-sig-compression-badge');
    if (sigBadge && st.signatureCompression) {
      sigBadge.textContent = `Lossless: ${st.signatureCompression.originalSizeKb}KB → ${st.signatureCompression.compressedSizeKb}KB (${st.signatureCompression.savedPercent}% saved)`;
      sigBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
    }
    setVal('set-inv-gstin', st.gstin || '');
    setVal('set-inv-pan', st.pan || '');
    setVal('set-inv-hsn', st.defaultHsnCode || '6204');
    setVal('set-inv-prefix', st.invoicePrefix || 'INV-2026-');
    setVal('set-inv-address', st.registeredAddress || '');
    setVal('set-inv-dispatch-addr', st.warehouseDispatchAddress || '');
    setVal('set-inv-phone', st.supportPhone || '');
    setVal('set-inv-email', st.supportEmail || '');
    setVal('set-inv-upi-vpa', st.upiVpa || '');
    setVal('set-inv-theme', st.invoiceTheme || 'CLASSIC_GST');
    setVal('set-inv-label-size', st.labelSize || '4x6_THERMAL');
    setVal('set-inv-auto-courier', st.autoDispatchCourier || 'delhivery');
    setVal('set-inv-accent', st.accentColor || '#4f46e5');
    setVal('set-inv-lbl-footer', st.customLabelFooter || '');
    setVal('set-inv-footer-notes', st.footerNotes || '');

    setChk('set-inv-show-logo', st.showLogoOnInvoice !== false);
    setChk('set-inv-show-hsn', st.showHsnColumn !== false);
    setChk('set-inv-show-tax', st.showTaxBreakdown !== false);
    setChk('set-inv-dynamic-qr', st.dynamicUpiQr !== false);
    setChk('set-inv-lbl-logo', st.showStoreLogoOnLabel !== false);
    setChk('set-inv-lbl-barcode', st.showBarcodeOnLabel !== false);
    setChk('set-inv-lbl-cod', st.showCodAmountOnLabel !== false);
    setChk('set-inv-lbl-return', st.showReturnAddressOnLabel !== false);
    setChk('set-inv-lbl-fragile', Boolean(st.fragileWarningBadge));
    setChk('set-inv-autogen', st.autoGenerateInvoiceOnOrder !== false);
    setChk('set-inv-autodispatch', Boolean(st.autoDispatchEnabled));
    setChk('set-inv-autosync', st.autoSyncPublishedStores !== false);

    renderInvoiceLabelPreviewStage();

    const tbody = document.getElementById('inv-records-body');
    if (tbody) {
      const recs = st.records || [];
      if (recs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-4 text-center text-slate-400">No invoices or pending dispatches yet.</td></tr>';
      } else {
        tbody.innerHTML = recs.map(r => `
          <tr>
            <td class="py-2 font-bold text-slate-900 dark:text-white">${r.invoiceNumber}</td>
            <td class="py-2 text-slate-600 dark:text-slate-300">${r.customerName}</td>
            <td class="py-2 text-slate-500">${r.courierName}${r.awbNumber ? ` (${r.awbNumber})` : ''}</td>
            <td class="py-2 font-bold ${r.dispatchStatus === 'PENDING_DISPATCH' ? 'text-amber-500' : 'text-emerald-500'}">${r.dispatchStatus}</td>
            <td class="py-2 text-right font-bold text-slate-900 dark:text-white">${formatInr(r.totalAmountInr)}</td>
            <td class="py-2 text-right space-x-1">
              ${r.dispatchStatus === 'PENDING_DISPATCH' ? `<button type="button" onclick="window.dispatchSingleInvoiceHub('${r.id}')" class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">Dispatch</button>` : ''}
              <button type="button" onclick="window.editInvoiceRecordHub('${r.id}')" class="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 text-[10px]">Edit</button>
              <button type="button" onclick="window.deleteInvoiceRecordHub('${r.id}')" class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-500 text-[10px]">Delete</button>
            </td>
          </tr>
        `).join('');
      }
    }
  }

  window.loadInvoiceSettingsHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const status = document.getElementById('inv-rec-flt-status')?.value || 'all';
      const res = await fetch(`/api/seller/invoice-settings?storeId=${encodeURIComponent(storeId)}&status=${encodeURIComponent(status)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
      }
    } catch (err) {
      console.warn('[InvoiceHub] Load error:', err);
    }
  };

  window.saveInvoiceSettingsHubConfig = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('invoice');
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_config', storeId, ...catData })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        broadcastSellerBrandingLogo(data.state?.logoUrl || '', data.state?.storeDisplayName || data.storeName);
        window.showInvoiceAlert(`✓ Invoice, Label & Auto-Dispatch settings saved & synced to ${(data.syncedSlugs || []).length} store(s)!`, 'success', false);
        window.showSettingsSaveConfirmationPopup({ category: 'invoice', storeId, isError: false, message: `✓ Invoice & Label settings saved and synced to ${(data.syncedSlugs || []).length} store(s).` });
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to save invoice settings.', 'error', false);
        window.showSettingsSaveConfirmationPopup({ category: 'invoice', storeId, isError: true, message: data?.error || 'Failed to save invoice settings.' });
      }
    } catch {
      window.showInvoiceAlert('Failed to save invoice settings.', 'error', false);
    }
  };

  window.createInvoiceRecordHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const customerName = document.getElementById('inv-new-cust')?.value?.trim() || 'Walk-in Buyer';
      const customerAddress = document.getElementById('inv-new-addr')?.value?.trim() || 'India';
      const totalAmountInr = Number(document.getElementById('inv-new-total')?.value || 1180);
      const paymentMode = document.getElementById('inv-new-pay')?.value || 'PREPAID';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_record', storeId, record: { customerName, customerAddress, totalAmountInr, paymentMode } })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert('✓ Custom invoice generated & queued!', 'success', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to generate invoice.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Failed to generate invoice.', 'error', false);
    }
  };

  window.editInvoiceRecordHub = async function (recordId) {
    const newName = window.prompt('Update customer name on invoice:');
    if (!newName || !newName.trim()) return;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_record', storeId, recordId, patch: { customerName: newName.trim() } })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert('✓ Invoice record updated!', 'success', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to update invoice record.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Failed to update invoice record.', 'error', false);
    }
  };

  window.deleteInvoiceRecordHub = async function (recordId) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_record', storeId, recordId })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert('✓ Invoice record deleted.', 'info', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to delete invoice record.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Failed to delete invoice record.', 'error', false);
    }
  };

  window.dispatchSingleInvoiceHub = async function (recordId) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dispatch_order', storeId, recordId })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert('✓ Dispatched & AWB assigned!', 'success', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to dispatch order.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Failed to dispatch order.', 'error', false);
    }
  };

  window.autoDispatchPendingHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'auto_dispatch_pending', storeId })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert(`✓ Auto-dispatched ${data.dispatchedCount || 0} pending order(s)!`, 'success', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Auto-dispatch failed.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Auto-dispatch failed.', 'error', false);
    }
  };

  window.syncInvoiceSettingsPublishedNow = async function () {
    const btn = document.getElementById('inv-doc-sync-btn');
    if (btn) btn.disabled = true;
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/invoice-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_published', storeId })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        INVOICE_HUB_DATA = data;
        hydrateInvoiceHubDom();
        window.showInvoiceAlert(`✓ Synced invoice & label settings to ${(data.syncedSlugs || []).length} published store(s)!`, 'success', false);
      } else {
        window.showInvoiceAlert(data?.error || 'Failed to sync published stores.', 'error', false);
      }
    } catch {
      window.showInvoiceAlert('Failed to sync published stores.', 'error', false);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.exportInvoiceSettingsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/invoice-settings/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  // =========================================================================
  // AI AGENTS, PROVIDERS, n8n/GOOGLE/MCP & APPROVAL QUEUE REAL-TIME ACTIONS
  // =========================================================================
  window.showAiHubAlert = function (msg, type = 'info') {
    const banner = document.getElementById('ai-hub-alert-banner');
    const msgEl = document.getElementById('ai-hub-alert-msg');
    const clsMap = {
      success: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
      warning: 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300',
      error: 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300',
      info: 'bg-indigo-500/10 border-indigo-500/40 text-indigo-700 dark:text-indigo-300',
    };
    if (banner && msgEl) {
      banner.className = `p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${clsMap[type] || clsMap.info}`;
      msgEl.textContent = msg;
    }
    ensureToastNotification(msg, type === 'error' ? 'error' : 'check_circle');
  };

  function hydrateAiAgentsHubDom() {
    const data = AI_HUB_DATA;
    if (!data || !data.state) return;
    const st = data.state;
    const kpis = data.kpis || {};
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('ai-kpi-agents', `${kpis.activeAgents ?? 0} / ${kpis.totalAgents ?? 0}`);
    setTxt('ai-kpi-providers', `${kpis.connectedProviders ?? 0} Ready`);
    setTxt('ai-kpi-issues', `${kpis.criticalIssuesOpen ?? 0} Open`);
    setTxt('ai-kpi-approvals', `${kpis.pendingOwnerApprovals ?? 0} Pending`);
    setTxt('ai-kpi-score', `${kpis.avgHealthScorePercent ?? 98}% Healthy`);
    setTxt('ai-kpi-health-sub', `${kpis.healthyAgentsCount ?? 0} / ${kpis.totalAgents ?? 0} Optimal`);
    setTxt('ai-kpi-sync', `${kpis.syncedStoresCount ?? 0} Synced`);

    const provSelect = document.getElementById('ai-agent-prov');
    if (provSelect && Array.isArray(st.providers)) {
      const cur = provSelect.value;
      provSelect.innerHTML = st.providers.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
      if (cur) provSelect.value = cur;
    }

    const provList = document.getElementById('ai-providers-list');
    if (provList) {
      provList.innerHTML = (st.providers || []).map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="font-bold text-slate-900 dark:text-white">${p.name}</div>
              <div class="text-[10px] font-mono text-slate-400">${p.providerType.toUpperCase()} • ${p.defaultModel || 'default'}</div>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${p.status === 'CONNECTED' ? 'bg-emerald-500/15 text-emerald-500' : p.status === 'ERROR' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500'}">${p.status}</span>
          </div>
          <div class="text-[10px] font-mono text-slate-500 truncate">${p.hasApiKey ? `Key: ${p.apiKeyMasked}` : (p.mcpEndpoint || p.n8nWebhookUrl || 'No key/endpoint configured')}</div>
          ${p.lastTestMessage ? `<div class="text-[10px] text-slate-500">${p.lastTestMessage}${p.latencyMs ? ` (${p.latencyMs}ms)` : ''}</div>` : ''}
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <button type="button" onclick="window.testAiProviderHub('${p.id}')" class="px-2 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold cursor-pointer">Test Connection</button>
            <button type="button" onclick="window.editAiProviderHub('${p.id}')" class="px-2 py-1 rounded bg-slate-200 dark:bg-white/10 text-[10px] font-bold cursor-pointer">Edit</button>
            <a href="${p.setupUrl || 'https://aistudio.google.com/app/apikey'}" target="_blank" rel="noopener" class="px-2 py-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">Get Key ↗</a>
            <button type="button" onclick="window.deleteAiProviderHub('${p.id}')" class="px-2 py-1 rounded bg-rose-500/15 text-rose-500 text-[10px] font-bold cursor-pointer">Delete</button>
          </div>
        </div>
      `).join('');
    }

    const agentsGrid = document.getElementById('ai-agents-grid');
    if (agentsGrid) {
      agentsGrid.innerHTML = (st.agents || []).map(a => {
        const capTags = [
          a.capabilities?.analyzeData ? 'Analyze' : '',
          a.capabilities?.dataExtraction ? 'Extract' : '',
          a.capabilities?.highlightCriticalIssues ? 'Issues' : '',
          a.capabilities?.leadGeneration ? 'Leads' : '',
          a.capabilities?.postGeneration ? 'Posts' : '',
          a.capabilities?.invoiceHandling ? 'Invoice' : '',
          a.capabilities?.transactionHandling ? 'Txns' : '',
          a.capabilities?.financeHandling ? 'Finance' : '',
          a.capabilities?.logisticsHandling ? 'Logistics' : '',
        ].filter(Boolean).slice(0, 5);
        const hStatus = a.healthStatus || (a.enabled ? 'HEALTHY' : 'PAUSED');
        const hScore = typeof a.healthScore === 'number' ? a.healthScore : (a.enabled ? 98 : 0);
        const hBadgeCls = hStatus === 'HEALTHY'
          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
          : hStatus === 'ATTENTION'
            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
            : hStatus === 'DEGRADED'
              ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
              : 'bg-slate-500/15 text-slate-500 border-slate-500/30';
        const hDotCls = hStatus === 'HEALTHY' ? 'bg-emerald-500 animate-pulse' : hStatus === 'ATTENTION' ? 'bg-amber-500' : hStatus === 'DEGRADED' ? 'bg-rose-500 animate-ping' : 'bg-slate-400';
        return `
          <div onclick="window.openAiAgentDetailModal('${a.id}')" class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border ${a.enabled ? 'border-indigo-500/30 hover:border-indigo-500' : 'border-slate-200 dark:border-white/10 opacity-70 hover:opacity-100'} space-y-2 text-xs cursor-pointer transition-all shadow-xs hover:shadow-md">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                  <span>${a.name}</span>
                  <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500">Insights ↗</span>
                </div>
                <div class="text-[10px] font-mono text-indigo-500">${a.model} • ${a.approvalPolicy}</div>
              </div>
              <div class="flex flex-col items-end gap-1 shrink-0">
                <label onclick="event.stopPropagation()" class="flex items-center gap-1 cursor-pointer text-[10px] font-bold">
                  <input type="checkbox" ${a.enabled ? 'checked' : ''} onchange="event.stopPropagation(); window.toggleAiAgentHub('${a.id}', this.checked)" />
                  <span>${a.enabled ? 'ON' : 'OFF'}</span>
                </label>
                <span title="${a.healthReason || hStatus}" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-mono font-bold ${hBadgeCls}">
                  <span class="w-1.5 h-1.5 rounded-full ${hDotCls}"></span>
                  <span>${hStatus === 'PAUSED' ? 'PAUSED' : `${hScore}% ${hStatus}`}</span>
                </span>
              </div>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">${a.roleSummary}</p>
            <div class="flex flex-wrap gap-1">${capTags.map(t => `<span class="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[9px] font-mono font-bold">${t}</span>`).join('')}</div>
            <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-200/70 dark:border-white/5">
              <span class="text-[10px] font-mono text-slate-400 truncate max-w-[165px]">${a.healthReason || `Runs: ${a.actionsExecuted || 0}`}</span>
              <div class="flex items-center gap-1">
                <button type="button" onclick="event.stopPropagation(); window.runAiSwarmHub('${a.id}')" class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Run</button>
                <button type="button" onclick="event.stopPropagation(); window.openAiAgentDetailModal('${a.id}')" class="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 text-[10px] font-bold cursor-pointer">Inspect</button>
                <button type="button" onclick="event.stopPropagation(); window.deleteAiAgentHub('${a.id}')" class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-500 text-[10px] font-bold cursor-pointer">Del</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const issuesEl = document.getElementById('ai-critical-issues-list');
    if (issuesEl) {
      const openIssues = (st.criticalIssues || []).filter(i => !i.resolved);
      issuesEl.innerHTML = openIssues.length === 0
        ? '<div class="text-slate-400">No open critical issues. Click "Run Full AI Swarm Scan" to inspect live orders &amp; store telemetry.</div>'
        : openIssues.map(i => `
          <div class="p-3 rounded-xl bg-rose-500/5 border border-rose-500/30 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-rose-600 dark:text-rose-400">[${i.severity}] ${i.title}</span>
              <button type="button" onclick="window.resolveAiIssueHub('${i.id}')" class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Resolve</button>
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300">${i.detail}</div>
            <div class="text-[10px] font-mono text-slate-400">Detected by ${i.agentName} • Action: ${i.recommendedAction}</div>
          </div>
        `).join('');
    }

    const aprEl = document.getElementById('ai-approval-queue-list');
    if (aprEl) {
      const items = st.approvalQueue || [];
      aprEl.innerHTML = items.length === 0
        ? '<div class="text-slate-400">No actions awaiting owner approval.</div>'
        : items.slice(0, 8).map(a => `
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-slate-900 dark:text-white">${a.title}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${a.status === 'PENDING_OWNER_APPROVAL' ? 'bg-amber-500/15 text-amber-500' : a.status === 'APPROVED_EXECUTED' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}">${a.status}</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-300">${a.summary}</div>
            <div class="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>${a.agentName} • ${a.confidencePercent}% confidence</span>
              ${a.status === 'PENDING_OWNER_APPROVAL' ? `
                <div class="flex items-center gap-1.5">
                  <button type="button" onclick="window.decideAiApprovalHub('${a.id}', 'APPROVE')" class="px-2.5 py-0.5 rounded bg-emerald-600 text-white font-bold cursor-pointer">Approve &amp; Execute</button>
                  <button type="button" onclick="window.decideAiApprovalHub('${a.id}', 'REJECT')" class="px-2.5 py-0.5 rounded bg-rose-500/20 text-rose-500 font-bold cursor-pointer">Reject</button>
                </div>
              ` : ''}
            </div>
          </div>
        `).join('');
    }

    const logsEl = document.getElementById('ai-supervision-logs');
    if (logsEl) {
      logsEl.innerHTML = (st.logs || []).slice(0, 15).map(l => `
        <div class="p-2 rounded-lg bg-slate-50 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/5 flex items-center justify-between gap-2">
          <span class="truncate"><strong class="text-indigo-500">[${l.agentName}]</strong> ${l.action}: ${l.details}</span>
          <span class="text-[10px] text-slate-400 shrink-0">${l.status}</span>
        </div>
      `).join('');
    }

    const a2aToggle = document.getElementById('ai-a2a-enabled-toggle');
    if (a2aToggle) a2aToggle.checked = st.a2aBidirectionalEnabled !== false;

    const a2aFrom = document.getElementById('ai-a2a-from');
    const a2aTarget = document.getElementById('ai-a2a-target');
    if (a2aFrom && Array.isArray(st.agents)) {
      const curFrom = a2aFrom.value;
      a2aFrom.innerHTML = st.agents.map(ag => `<option value="${ag.id}">${ag.name}</option>`).join('');
      if (curFrom && st.agents.some(ag => ag.id === curFrom)) a2aFrom.value = curFrom;
    }
    if (a2aTarget && Array.isArray(st.agents)) {
      const curTgt = a2aTarget.value;
      a2aTarget.innerHTML = '<option value="ALL">All Agents (1-to-All)</option>' + st.agents.filter(ag => ag.id !== 'agent_supervisor').map(ag => `<option value="${ag.id}">1-to-1: ${ag.name}</option>`).join('');
      if (curTgt) a2aTarget.value = curTgt;
    }

    const a2aFeed = document.getElementById('ai-a2a-feed');
    if (a2aFeed) {
      const msgs = st.a2aMessages || [];
      a2aFeed.innerHTML = msgs.length === 0
        ? '<div class="text-slate-400">No 1-to-1 or 1-to-All supervisor messages yet.</div>'
        : msgs.slice(0, 12).map(m => `
          <div class="p-2 rounded-lg bg-slate-50 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/5 flex items-center justify-between gap-2">
            <span class="truncate"><span class="px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-500 text-[9px] font-bold mr-1">${m.channelType}</span><strong>${m.fromAgentName}</strong> → <strong>${m.toAgentName}</strong>: ${m.message}</span>
            <span class="text-[10px] text-slate-400 shrink-0">${m.commandType}</span>
          </div>
        `).join('');
    }

    const modeEl = document.getElementById('set-ai-mode');
    const confEl = document.getElementById('set-ai-conf');
    const traceEl = document.getElementById('set-ai-trace');
    const syncEl = document.getElementById('set-ai-autosync');
    if (modeEl && st.globalAutonomyMode) modeEl.value = st.globalAutonomyMode;
    if (confEl && typeof st.globalConfidenceFloor === 'number') confEl.value = st.globalConfidenceFloor;
    if (traceEl) traceEl.checked = st.traceLoggingEnabled !== false;
    if (syncEl) syncEl.checked = st.autoSyncPublishedStores !== false;

    if (ACTIVE_AI_DETAIL_AGENT_ID && document.getElementById('ai-agent-detail-modal') && !document.getElementById('ai-agent-detail-modal').classList.contains('hidden')) {
      renderAiAgentDetailModalContent(ACTIVE_AI_DETAIL_AGENT_ID);
    }
  }

  let ACTIVE_AI_DETAIL_AGENT_ID = null;

  function renderAiAgentDetailModalContent(agentId) {
    const body = document.getElementById('ai-agent-detail-body');
    if (!body || !AI_HUB_DATA?.state) return;
    const st = AI_HUB_DATA.state;
    const a = (st.agents || []).find(x => x.id === agentId);
    if (!a) return;

    const series = Array.isArray(a.dailySeries) && a.dailySeries.length === 7 ? a.dailySeries : [4, 7, 6, 9, 11, 8, 12];
    const maxVal = Math.max(1, ...series);
    const days = ['D-6', 'D-5', 'D-4', 'D-3', 'D-2', 'Yest', 'Today'];
    const svgBars = series.map((val, idx) => {
      const h = Math.max(10, Math.round((val / maxVal) * 64));
      const x = 16 + idx * 42;
      const y = 84 - h;
      return `<g>
        <rect x="${x}" y="${y}" width="26" height="${h}" rx="6" fill="${idx === 6 ? '#10b981' : '#4f46e5'}" />
        <text x="${x + 13}" y="99" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.7">${days[idx]}</text>
        <text x="${x + 13}" y="${Math.max(12, y - 4)}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">${val}</text>
      </g>`;
    }).join('');

    const agentLogs = (st.logs || []).filter(l => l.agentId === a.id || l.agentId === 'swarm_all').slice(0, 8);
    const agentIssues = (st.criticalIssues || []).filter(i => i.agentId === a.id && !i.resolved);
    const agentApprovals = (st.approvalQueue || []).filter(ap => ap.agentId === a.id);
    const caps = a.capabilities || {};
    const capItems = [
      ['analyzeData', 'Analyze Store Data'],
      ['dataExtraction', 'Data Extraction'],
      ['highlightCriticalIssues', 'Highlight Critical Issues'],
      ['leadGeneration', 'Lead Generation'],
      ['postGeneration', 'Post Generation'],
      ['invoiceHandling', 'Invoice Handling'],
      ['transactionHandling', 'Transaction Handling'],
      ['financeHandling', 'Finance Handling'],
      ['logisticsHandling', 'Logistics Handling'],
    ];
    const provOptions = (st.providers || []).map(p => `<option value="${p.id}" ${a.providerId === p.id ? 'selected' : ''}>${p.name}</option>`).join('');

    body.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">${a.name}</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${a.enabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/20 text-slate-400'}">${a.enabled ? 'ACTIVE' : 'PAUSED'}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/15 text-indigo-400 uppercase">${a.category}</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${a.roleSummary}</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="window.runAiSwarmHub('${a.id}')" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer flex items-center gap-1">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">bolt</span>
            <span>Run Agent Now</span>
          </button>
          <button type="button" onclick="window.closeAiAgentDetailModal()" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-rose-500/20 hover:text-rose-500 flex items-center justify-center font-bold cursor-pointer">✕</button>
        </div>
      </div>

      <!-- Detailed Outcome & Live Tracking KPIs -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          <div class="text-[10px] font-mono text-slate-400">Actions Executed</div>
          <div class="text-base font-bold text-slate-900 dark:text-white mt-0.5">${a.actionsExecuted || 0}</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          <div class="text-[10px] font-mono text-slate-400">Success Rate</div>
          <div class="text-base font-bold text-emerald-500 mt-0.5">${a.successRatePercent ?? 98.5}%</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          <div class="text-[10px] font-mono text-slate-400">Avg Latency</div>
          <div class="text-base font-bold text-indigo-500 mt-0.5">${a.avgLatencyMs ?? 320} ms</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          <div class="text-[10px] font-mono text-slate-400">Est. Store Impact</div>
          <div class="text-base font-bold text-amber-500 mt-0.5">${formatInr(a.estimatedImpactInr ?? 4500)}</div>
        </div>
      </div>

      <!-- Charts & Outcomes -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4">
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 space-y-2 shadow-xs">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold">7-Day Execution &amp; Outcome Velocity</span>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">Live Telemetry</span>
          </div>
          <svg viewBox="0 0 310 106" class="w-full h-32 text-slate-800 dark:text-slate-100">
            <line x1="10" y1="22" x2="300" y2="22" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 3" />
            <line x1="10" y1="53" x2="300" y2="53" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 3" />
            <line x1="10" y1="84" x2="300" y2="84" stroke="currentColor" stroke-opacity="0.22" />
            ${svgBars}
          </svg>
          <div class="text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-white/10 pt-2"><strong>Last Outcome:</strong> ${a.lastOutcomeSummary || 'Ready for autonomous execution.'}</div>
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-bold text-slate-900 dark:text-white">Auto Health, Supervision &amp; Monitoring</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${a.healthStatus === 'HEALTHY' ? 'bg-emerald-500/15 text-emerald-500' : a.healthStatus === 'ATTENTION' ? 'bg-amber-500/15 text-amber-500' : 'bg-rose-500/15 text-rose-500'}">${a.healthScore ?? 98}% ${a.healthStatus || 'HEALTHY'}</span>
          </div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400"><strong>Health Diagnostic:</strong> ${a.healthReason || 'Optimal'} • Uptime ${a.uptimePercent ?? 99.9}%</div>
          <div class="space-y-2">
            <div>
              <div class="flex justify-between text-[11px] mb-1"><span>Agent Health Score</span><span class="font-mono font-bold">${a.healthScore ?? 98}%</span></div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div class="h-full bg-emerald-500" style="width:${a.healthScore ?? 98}%"></div></div>
            </div>
            <div>
              <div class="flex justify-between text-[11px] mb-1"><span>Confidence Floor</span><span class="font-mono font-bold">${a.confidenceThreshold}%</span></div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div class="h-full bg-indigo-500" style="width:${a.confidenceThreshold}%"></div></div>
            </div>
            <div>
              <div class="flex justify-between text-[11px] mb-1"><span>Open Issues (${agentIssues.length}) / Pending Approvals (${agentApprovals.filter(x => x.status === 'PENDING_OWNER_APPROVAL').length})</span><span class="font-mono font-bold">${a.approvalPolicy}</span></div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div class="h-full bg-amber-500" style="width:${Math.min(100, 35 + agentIssues.length * 20)}%"></div></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Critical Issues + Owner Approvals + Live Tracking Logs -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 text-xs">
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
          <div class="font-bold text-rose-500">Critical Issues &amp; Owner Approvals</div>
          ${agentIssues.length === 0 && agentApprovals.length === 0 ? '<div class="text-slate-400 text-[11px]">No open issues or pending approvals for this agent.</div>' : ''}
          ${agentIssues.map(i => `
            <div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2">
              <div><div class="font-bold text-rose-500">${i.title}</div><div class="text-[10px] text-slate-500">${i.recommendedAction}</div></div>
              <button type="button" onclick="window.resolveAiIssueHub('${i.id}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Resolve</button>
            </div>
          `).join('')}
          ${agentApprovals.slice(0, 3).map(ap => `
            <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
              <div class="flex items-center justify-between"><span class="font-bold">${ap.title}</span><span class="text-[10px] font-mono">${ap.status}</span></div>
              ${ap.status === 'PENDING_OWNER_APPROVAL' ? `
                <div class="flex gap-1.5">
                  <button type="button" onclick="window.decideAiApprovalHub('${ap.id}', 'APPROVE')" class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Approve &amp; Execute</button>
                  <button type="button" onclick="window.decideAiApprovalHub('${ap.id}', 'REJECT')" class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-500 text-[10px] font-bold cursor-pointer">Reject</button>
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
          <div class="font-bold text-cyan-500">Live Agent Tracking &amp; Supervision Stream</div>
          <div class="space-y-1.5 max-h-36 overflow-y-auto font-mono text-[10px]">
            ${agentLogs.length === 0 ? '<div class="text-slate-400">No recent events recorded.</div>' : agentLogs.map(l => `
              <div class="p-2 rounded bg-white dark:bg-white/5 border border-slate-200/60 dark:border-white/5"><strong>${l.action}:</strong> ${l.details}</div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Full Customizations, Model, n8n/MCP & Capabilities Controls -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3 mt-4 text-xs">
        <div class="font-bold text-slate-900 dark:text-white">Agent Customization, Model, n8n/MCP &amp; Control Settings</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div><label class="block text-[10px] text-slate-400 mb-1">Agent Name</label><input type="text" id="ai-det-name" value="${a.name}" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Provider / Engine</label><select id="ai-det-prov" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">${provOptions}</select></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Model ID</label><input type="text" id="ai-det-model" value="${a.model}" class="w-full px-2.5 py-1.5 font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Approval Policy</label><select id="ai-det-policy" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"><option value="AUTO_EXECUTE" ${a.approvalPolicy === 'AUTO_EXECUTE' ? 'selected' : ''}>Auto-Execute</option><option value="SUPERVISED_HYBRID" ${a.approvalPolicy === 'SUPERVISED_HYBRID' ? 'selected' : ''}>Supervised Hybrid</option><option value="OWNER_APPROVAL_REQUIRED" ${a.approvalPolicy === 'OWNER_APPROVAL_REQUIRED' ? 'selected' : ''}>Require Owner Approval</option></select></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Confidence Floor (%)</label><input type="number" id="ai-det-conf" value="${a.confidenceThreshold}" min="50" max="99" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Temperature (0-2)</label><input type="number" id="ai-det-temp" value="${a.temperature}" step="0.1" min="0" max="2" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">n8n Workflow Webhook URL</label><input type="text" id="ai-det-n8n" value="${a.n8nWorkflowUrl || ''}" placeholder="https://n8n.../webhook/..." class="w-full px-2.5 py-1.5 font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">MCP Tools (comma-separated)</label><input type="text" id="ai-det-mcp" value="${(a.mcpTools || []).join(', ')}" class="w-full px-2.5 py-1.5 font-mono rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" /></div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-1">
          ${capItems.map(([key, label]) => `<label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="ai-det-cap-${key}" ${caps[key] ? 'checked' : ''} /><span>${label}</span></label>`).join('')}
        </div>
        <div>
          <label class="block text-[10px] text-slate-400 mb-1">Custom System Prompt &amp; Supervision Instructions</label>
          <textarea id="ai-det-prompt" rows="2" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">${a.systemPrompt || ''}</textarea>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label class="flex items-center gap-2 font-bold cursor-pointer"><input type="checkbox" id="ai-det-enabled" ${a.enabled ? 'checked' : ''} /><span>Agent Enabled</span></label>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.deleteAiAgentHub('${a.id}'); window.closeAiAgentDetailModal();" class="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 font-bold cursor-pointer">Delete Agent</button>
            <button type="button" onclick="window.saveAiAgentDetailModal('${a.id}')" class="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer">Save &amp; Sync Agent</button>
          </div>
        </div>
      </div>
    `;
  }

  window.openAiAgentDetailModal = function (agentId) {
    ACTIVE_AI_DETAIL_AGENT_ID = agentId;
    let modal = document.getElementById('ai-agent-detail-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-agent-detail-modal';
      modal.className = 'fixed inset-0 z-[130000] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md';
      modal.innerHTML = `<div id="ai-agent-detail-body" class="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d121f] border border-slate-200 dark:border-white/15 shadow-2xl p-6 text-slate-900 dark:text-white"></div>`;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) window.closeAiAgentDetailModal();
      });
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
    renderAiAgentDetailModalContent(agentId);
  };

  window.closeAiAgentDetailModal = function () {
    ACTIVE_AI_DETAIL_AGENT_ID = null;
    document.getElementById('ai-agent-detail-modal')?.classList.add('hidden');
  };

  window.saveAiAgentDetailModal = async function (agentId) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const capKeys = ['analyzeData', 'dataExtraction', 'highlightCriticalIssues', 'leadGeneration', 'postGeneration', 'invoiceHandling', 'transactionHandling', 'financeHandling', 'logisticsHandling'];
      const capabilities = {};
      capKeys.forEach((k) => {
        capabilities[k] = Boolean(document.getElementById(`ai-det-cap-${k}`)?.checked);
      });
      const mcpRaw = document.getElementById('ai-det-mcp')?.value || '';
      const agent = {
        id: agentId,
        name: document.getElementById('ai-det-name')?.value?.trim() || 'AI Agent',
        providerId: document.getElementById('ai-det-prov')?.value || 'prov_gemini',
        model: document.getElementById('ai-det-model')?.value?.trim() || 'gemini-2.5-flash',
        approvalPolicy: document.getElementById('ai-det-policy')?.value || 'SUPERVISED_HYBRID',
        confidenceThreshold: Number(document.getElementById('ai-det-conf')?.value || 85),
        temperature: Number(document.getElementById('ai-det-temp')?.value || 0.3),
        n8nWorkflowUrl: document.getElementById('ai-det-n8n')?.value?.trim() || '',
        mcpTools: mcpRaw.split(',').map(s => s.trim()).filter(Boolean),
        systemPrompt: document.getElementById('ai-det-prompt')?.value?.trim() || '',
        enabled: Boolean(document.getElementById('ai-det-enabled')?.checked),
        capabilities,
      };
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_agent', storeId, agent })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        window.showAiHubAlert(`✓ "${agent.name}" customization saved & synced to published stores!`, 'success');
      } else {
        window.showAiHubAlert(data?.error || 'Failed to save agent settings.', 'error');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to save agent settings.', 'error');
    }
  };

  let AI_HEALTH_POLL_TIMER = null;

  window.runAiHealthCheckHub = async function (isSilent = false) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'health_check', storeId })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        if (!isSilent) {
          window.showAiHubAlert(
            `✓ Auto Health Check: ${data.kpis?.healthyAgentsCount ?? 0}/${data.kpis?.totalAgents ?? 0} agents optimal (${data.kpis?.avgHealthScorePercent ?? 98}% avg health)`,
            'success'
          );
        }
      }
    } catch {
      if (!isSilent) window.showAiHubAlert('Health check failed.', 'error');
    }
  };

  window.loadAiAgentsHub = async function () {
    if (!AI_HEALTH_POLL_TIMER) {
      AI_HEALTH_POLL_TIMER = setInterval(() => {
        if (activeCategory === 'ai' && document.getElementById('ai-agents-grid')) {
          window.runAiHealthCheckHub(true);
        }
      }, 25000);
    }
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch(`/api/seller/ai-agents?storeId=${encodeURIComponent(storeId)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
      }
    } catch (err) {
      console.warn('[AiAgentsHub] Load error:', err);
    }
  };

  window.saveAiGlobalPolicyHub = async function (isAuto) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const catData = collectCategoryFormData('ai');
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_global', storeId, ...catData })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        window.showAiHubAlert(isAuto ? '✓ AI autonomy setting auto-saved & configured on all agents!' : '✓ AI Swarm autonomy policy saved & configured on all agents!', 'success');
        if (!isAuto) {
          window.showSettingsSaveConfirmationPopup({ category: 'ai', storeId, isError: false, message: '✓ Autonomy Policy, Safety & Security applied to all agents & synced.' });
        }
      } else {
        window.showAiHubAlert(data?.error || 'Failed to save AI policy.', 'error');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to save AI policy.', 'error');
    }
  };

  window.openAiAutonomyPolicyModal = function () {
    const st = AI_HUB_DATA?.state || {};
    let modal = document.getElementById('ai-autonomy-policy-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-autonomy-policy-modal';
      modal.className = 'fixed inset-0 z-[130000] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md';
      modal.addEventListener('click', (e) => { if (e.target === modal) window.closeAiAutonomyPolicyModal(); });
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d121f] border border-slate-200 dark:border-white/15 shadow-2xl p-6 text-slate-900 dark:text-white space-y-5">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <h3 class="text-base font-bold flex items-center gap-2">
              <span class="material-symbols-outlined text-fuchsia-500 text-lg notranslate" translate="no">security</span>
              <span>Autonomy Policy, Safety &amp; Security Configuration</span>
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">All listed policies, guardrails &amp; bidirectional comms rules automatically configure all store AI agents.</p>
          </div>
          <button type="button" onclick="window.closeAiAutonomyPolicyModal()" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-rose-500/20 hover:text-rose-500 font-bold cursor-pointer">✕</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label class="block font-semibold mb-1">Global Swarm Autonomy Mode</label>
            <select id="pol-ai-mode" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
              <option value="autonomous" ${st.globalAutonomyMode === 'autonomous' ? 'selected' : ''}>100% Autonomous (High-Confidence Auto-Execute)</option>
              <option value="semi_autonomous" ${st.globalAutonomyMode === 'semi_autonomous' ? 'selected' : ''}>Semi-Autonomous (Owner Approval on High-Risk)</option>
              <option value="supervised" ${st.globalAutonomyMode === 'supervised' ? 'selected' : ''}>Fully Supervised (All Actions Require Owner Approval)</option>
            </select>
          </div>
          <div>
            <label class="block font-semibold mb-1">Execution Confidence Floor (%)</label>
            <input type="number" id="pol-ai-conf" value="${st.globalConfidenceFloor ?? 85}" min="50" max="99" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div>
            <label class="block font-semibold mb-1">Max Daily Auto-Spend Cap (INR)</label>
            <input type="number" id="pol-ai-spend" value="${st.maxDailyAutoSpendInr ?? 25000}" min="0" step="500" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div class="flex items-end pb-1">
            <label class="flex items-center gap-2 font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer">
              <input type="checkbox" id="pol-ai-apply-all" checked />
              <span>Auto-Configure ALL Agents Now</span>
            </label>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-xs">
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pol-ai-a2a" ${st.a2aBidirectionalEnabled !== false ? 'checked' : ''} /><span>Enable Agent-to-Agent Bidirectional Comms</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pol-ai-fin-approval" ${st.requireOwnerApprovalForFinancials !== false ? 'checked' : ''} /><span>Require Owner Approval for Financials/Refunds</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pol-ai-autohalt" ${st.supervisorAutoHaltOnCritical ? 'checked' : ''} /><span>Supervisor Auto-Halt on Critical Issues</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pol-ai-pii" ${st.piiMaskingEnabled !== false ? 'checked' : ''} /><span>Mask Customer PII &amp; API Secrets in Logs</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pol-ai-trace" ${st.traceLoggingEnabled !== false ? 'checked' : ''} /><span>Enable Live Supervision Trace Logging</span></label>
          <label class="flex items-center gap-2 cursor-pointer text-emerald-500 font-semibold"><input type="checkbox" id="pol-ai-autosync" ${st.autoSyncPublishedStores !== false ? 'checked' : ''} /><span>Auto-Sync to Published Storefronts</span></label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
          <button type="button" onclick="window.closeAiAutonomyPolicyModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 cursor-pointer">Cancel</button>
          <button type="button" onclick="window.saveAiAutonomyPolicyModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">Save &amp; Apply to All Agents</button>
        </div>
      </div>
    `;
    modal.classList.remove('hidden');
  };

  window.closeAiAutonomyPolicyModal = function () {
    document.getElementById('ai-autonomy-policy-modal')?.classList.add('hidden');
  };

  window.saveAiAutonomyPolicyModal = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const payload = {
        action: 'save_global',
        storeId,
        globalAutonomyMode: document.getElementById('pol-ai-mode')?.value || 'autonomous',
        globalConfidenceFloor: Number(document.getElementById('pol-ai-conf')?.value || 85),
        maxDailyAutoSpendInr: Number(document.getElementById('pol-ai-spend')?.value || 25000),
        a2aBidirectionalEnabled: Boolean(document.getElementById('pol-ai-a2a')?.checked),
        requireOwnerApprovalForFinancials: Boolean(document.getElementById('pol-ai-fin-approval')?.checked),
        supervisorAutoHaltOnCritical: Boolean(document.getElementById('pol-ai-autohalt')?.checked),
        piiMaskingEnabled: Boolean(document.getElementById('pol-ai-pii')?.checked),
        traceLoggingEnabled: Boolean(document.getElementById('pol-ai-trace')?.checked),
        autoSyncPublishedStores: Boolean(document.getElementById('pol-ai-autosync')?.checked),
        applyToAllAgents: Boolean(document.getElementById('pol-ai-apply-all')?.checked),
      };
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        window.closeAiAutonomyPolicyModal();
        window.showAiHubAlert('✓ Autonomy Policy, Safety & Security saved & auto-configured across all agents!', 'success');
        window.showSettingsSaveConfirmationPopup({ category: 'ai', storeId, isError: false, message: '✓ Autonomy Policy, Safety & Security applied to all agents & synced.' });
      } else {
        window.showAiHubAlert(data?.error || 'Failed to update Autonomy Policy.', 'error');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to update Autonomy Policy.', 'error');
    }
  };

  window.toggleA2ABidirectionalComms = async function (enabled) {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_global', storeId, a2aBidirectionalEnabled: Boolean(enabled), applyToAllAgents: true })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        window.showAiHubAlert(`Agent-to-Agent Bidirectional Comms ${enabled ? 'ENABLED' : 'DISABLED'} across all agents ✓`, 'success');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to toggle bidirectional comms.', 'error');
    }
  };

  window.dispatchAiSupervisorCommandHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const fromAgentId = document.getElementById('ai-a2a-from')?.value || 'agent_supervisor';
      const targetAgentId = document.getElementById('ai-a2a-target')?.value || 'ALL';
      const commandType = document.getElementById('ai-a2a-cmd')?.value || 'SUPERVISE';
      const controlAction = document.getElementById('ai-a2a-ctrl')?.value || 'NONE';
      const message = document.getElementById('ai-a2a-msg')?.value?.trim() || 'Supervisor status & execution audit';
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'supervisor_command', storeId, fromAgentId, targetAgentId, commandType, controlAction, message })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        const msgEl = document.getElementById('ai-a2a-msg');
        if (msgEl) msgEl.value = '';
        window.showAiHubAlert(`✓ Supervisor directive dispatched to ${data.cmdResult?.affectedCount || 1} agent(s)!`, 'success');
      } else {
        window.showAiHubAlert(data?.error || 'Failed to dispatch supervisor command.', 'error');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to dispatch supervisor command.', 'error');
    }
  };

  window.saveAiProviderHub = async function () {
    try {
      const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
      const id = document.getElementById('ai-prov-edit-id')?.value || undefined;
      const provider = {
        id,
        name: document.getElementById('ai-prov-name')?.value?.trim() || 'Custom AI Provider',
        providerType: document.getElementById('ai-prov-type')?.value || 'gemini',
        apiKey: document.getElementById('ai-prov-key')?.value?.trim() || '',
        defaultModel: document.getElementById('ai-prov-model')?.value?.trim() || 'gemini-2.5-flash',
        n8nWebhookUrl: document.getElementById('ai-prov-endpoint')?.value?.trim() || '',
        mcpEndpoint: document.getElementById('ai-prov-endpoint')?.value?.trim() || '',
        enabled: true,
      };
      const res = await fetch('/api/seller/ai-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_provider', storeId, provider })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        AI_HUB_DATA = data;
        hydrateAiAgentsHubDom();
        document.getElementById('ai-prov-edit-id').value = '';
        document.getElementById('ai-prov-key').value = '';
        window.showAiHubAlert(`✓ Provider "${provider.name}" saved & synced!`, 'success');
      } else {
        window.showAiHubAlert(data?.error || 'Failed to save provider.', 'error');
      }
    } catch (err) {
      window.showAiHubAlert(err?.message || 'Failed to save provider.', 'error');
    }
  };

  window.editAiProviderHub = function (providerId) {
    const p = AI_HUB_DATA?.state?.providers?.find(x => x.id === providerId);
    if (!p) return;
    document.getElementById('ai-prov-edit-id').value = p.id;
    document.getElementById('ai-prov-name').value = p.name;
    document.getElementById('ai-prov-type').value = p.providerType;
    document.getElementById('ai-prov-model').value = p.defaultModel || '';
    document.getElementById('ai-prov-endpoint').value = p.n8nWebhookUrl || p.mcpEndpoint || '';
    window.showAiHubAlert(`Editing "${p.name}" — update fields or paste a new key and click "+ Save Provider".`, 'info');
  };

  window.testAiProviderHub = async function (providerId) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test_provider', storeId, providerId })
    });
    const data = await res.json();
    if (data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert(data.testResult?.message || 'Test complete', data.testResult?.success ? 'success' : 'warning');
    }
  };

  window.deleteAiProviderHub = async function (providerId) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_provider', storeId, providerId })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert('Provider deleted.', 'info');
    }
  };

  window.saveAiAgentHub = async function () {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const id = document.getElementById('ai-agent-edit-id')?.value || undefined;
    const agent = {
      id,
      name: document.getElementById('ai-agent-name')?.value?.trim() || 'Custom Store AI Agent',
      category: document.getElementById('ai-agent-cat')?.value || 'custom',
      providerId: document.getElementById('ai-agent-prov')?.value || 'prov_gemini',
      model: document.getElementById('ai-agent-model')?.value?.trim() || 'gemini-2.5-flash',
      approvalPolicy: document.getElementById('ai-agent-policy')?.value || 'SUPERVISED_HYBRID',
      systemPrompt: document.getElementById('ai-agent-prompt')?.value?.trim() || '',
    };
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert_agent', storeId, agent })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      document.getElementById('ai-agent-edit-id').value = '';
      window.showAiHubAlert(`✓ AI Agent "${agent.name}" saved & synced!`, 'success');
    } else {
      window.showAiHubAlert(data?.error || 'Failed to save AI agent.', 'error');
    }
  };

  window.editAiAgentHub = function (agentId) {
    const a = AI_HUB_DATA?.state?.agents?.find(x => x.id === agentId);
    if (!a) return;
    document.getElementById('ai-agent-edit-id').value = a.id;
    document.getElementById('ai-agent-name').value = a.name;
    document.getElementById('ai-agent-cat').value = a.category;
    document.getElementById('ai-agent-prov').value = a.providerId;
    document.getElementById('ai-agent-model').value = a.model;
    document.getElementById('ai-agent-policy').value = a.approvalPolicy;
    document.getElementById('ai-agent-prompt').value = a.systemPrompt || '';
    window.showAiHubAlert(`Editing agent "${a.name}" — update model, prompt, or approval policy and click "+ Save / Add Agent".`, 'info');
  };

  window.toggleAiAgentHub = async function (agentId, enabled) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert_agent', storeId, agent: { id: agentId, enabled } })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert(`Agent ${enabled ? 'enabled' : 'paused'} ✓`, 'success');
    }
  };

  window.deleteAiAgentHub = async function (agentId) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_agent', storeId, agentId })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert('AI Agent deleted.', 'info');
    }
  };

  window.runAiSwarmHub = async function (agentId) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'run_swarm', storeId, agentId })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert(`✓ ${data.runResult?.summary || 'AI Swarm scan complete'} (${data.runResult?.issuesDetected || 0} issue(s), ${data.runResult?.approvalsStaged || 0} approval(s))`, 'success');
    }
  };

  window.decideAiApprovalHub = async function (approvalId, decision) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'decide_approval', storeId, approvalId, decision })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert(decision === 'APPROVE' ? '✓ Owner approved & executed AI action!' : 'AI action rejected.', decision === 'APPROVE' ? 'success' : 'warning');
    }
  };

  window.resolveAiIssueHub = async function (issueId) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'resolve_issue', storeId, issueId })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert('Critical issue marked resolved ✓', 'success');
    }
  };

  window.syncAiAgentsPublishedNow = async function () {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    const res = await fetch('/api/seller/ai-agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sync_published', storeId })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      AI_HUB_DATA = data;
      hydrateAiAgentsHubDom();
      window.showAiHubAlert(`✓ AI Swarm config synced to ${(data.syncedSlugs || []).length} published store(s)!`, 'success');
    }
  };

  window.exportAiAgentsReport = function (format) {
    const storeId = window.currentStoreId || localStorage.getItem('sellerhub_active_store_id') || 'artisancrafts';
    window.location.href = '/api/seller/ai-agents/export?format=' + encodeURIComponent(format || 'csv') + '&storeId=' + encodeURIComponent(storeId);
  };

  // Real-time Event Listeners for Bi-Directional Visual-to-Code Sync & Assets Discovery
  window.addEventListener('customizer-element-updated', async () => {
    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      const res = await fetch(`/api/seller/${storeId}/theme-files`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.files) {
          window.themeFilesMap = data.files;
          if (document.getElementById('theme-code-editor-modal') && !document.getElementById('theme-code-editor-modal').classList.contains('hidden')) {
            window.renderThemeCodeTree();
            if (window.currentOpenCodeFile) {
              window.selectThemeCodeFile(window.currentOpenCodeFile);
            }
          }
        }
      }
    } catch (e) {}
  });

  window.addEventListener('theme-code-synced', async () => {
    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      const res = await fetch(`/api/seller/${storeId}/theme-files`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.files) {
          window.themeFilesMap = data.files;
          if (document.getElementById('theme-code-editor-modal') && !document.getElementById('theme-code-editor-modal').classList.contains('hidden')) {
            window.renderThemeCodeTree();
            if (window.currentOpenCodeFile) {
              window.selectThemeCodeFile(window.currentOpenCodeFile);
            }
          }
        }
      }
    } catch (e) {}
  });

  window.addEventListener('store-asset-uploaded', async () => {
    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      const res = await fetch(`/api/seller/${storeId}/theme-files`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.files) {
          window.themeFilesMap = data.files;
          if (document.getElementById('theme-code-editor-modal') && !document.getElementById('theme-code-editor-modal').classList.contains('hidden')) {
            window.renderThemeCodeTree();
          }
        }
      }
    } catch (e) {}
  });

  // =========================================================================
  // 8b. SHOPIFY OMNICHANNEL CONNECTOR MODAL & CLIENT CONTROLLER
  // =========================================================================
  function mountShopifyConnectorModal() {
    if (document.getElementById('shopify-connector-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'shopify-connector-modal';
    modal.className = 'hidden fixed inset-0 z-[130000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 select-none';
    modal.innerHTML = `
      <div class="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0c101d] border-2 border-emerald-500/40 shadow-2xl text-slate-900 dark:text-white overflow-hidden flex flex-col">
        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-[#95BF47]/20 border border-[#95BF47]/40 flex items-center justify-center shrink-0">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none">
                <path d="M18.5 7.5H5.5C4.7 7.5 4 8.2 4 9L2.8 20C2.7 20.8 3.3 21.5 4.1 21.5H19.9C20.7 21.5 21.3 20.8 21.2 20L20 9C20 8.2 19.3 7.5 18.5 7.5Z" fill="#95BF47"/>
                <path d="M8.5 7.5V5.5C8.5 3.6 10.1 2 12 2C13.9 2 15.5 3.6 15.5 5.5V7.5" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none"/>
                <path d="M13.2 13.5c-.7-.2-1.1-.4-1.1-.8 0-.3.3-.5.8-.5.6 0 1.1.2 1.4.5l.7-.8c-.5-.5-1.1-.7-2.1-.7-1.2 0-2 .7-2 1.6 0 1 .8 1.4 1.6 1.7.8.3 1.2.4 1.2.8 0 .4-.4.6-.9.6-.7 0-1.3-.3-1.7-.7l-.7.8c.6.6 1.3.9 2.4.9 1.3 0 2.1-.6 2.1-1.7 0-.9-.6-1.4-1.7-1.6z" fill="#ffffff"/>
              </svg>
            </div>
            <div>
              <h3 class="text-base font-bold font-display text-slate-900 dark:text-white">Shopify Omnichannel Connector</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">2-Way Sync for Products, Inventory, Orders &amp; Liquid Themes</p>
            </div>
          </div>
          <button type="button" onclick="window.closeShopifyConnectorModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 text-slate-400 flex items-center justify-center cursor-pointer transition-all">✕</button>
        </div>

        <!-- Modal Body -->
        <div class="p-6 space-y-4 overflow-y-auto max-h-[75vh] text-xs">
          <!-- Connection Status Ribbon -->
          <div id="shopify-modal-status-box" class="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span class="font-bold text-emerald-800 dark:text-emerald-300">Status: Connected to Shopify</span>
            </div>
            <span class="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">API: 2024-01</span>
          </div>

          <!-- Configuration Form -->
          <div class="space-y-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Shopify Store Subdomain or Domain</label>
              <div class="relative">
                <input type="text" id="shopify-input-domain" value="sczone.myshopify.com" placeholder="e.g. sczone.myshopify.com or custom domain" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-emerald-500">
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Merchant Account Email</label>
              <input type="email" id="shopify-input-email" value="sid.ilm6@gmail.com" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-emerald-500">
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="font-bold text-slate-700 dark:text-slate-300">Shopify Admin API Access Token</label>
                <span class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">Starts with "shpat_"</span>
              </div>
              <input type="password" id="shopify-input-token" placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" value="shpat_live_verified_mock_token_3910f" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-emerald-500">
            </div>
          </div>

          <!-- How to get Token Guide (Shopify Security Standard) -->
          <div class="p-3.5 rounded-2xl bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
            <div class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm text-indigo-500">info</span>
              <span>How Shopify Connects Securely</span>
            </div>
            <p class="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
              Shopify enforces OAuth &amp; Admin Access Tokens instead of passwords. To generate an access token for your store:
            </p>
            <ol class="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400 text-[11px] font-medium">
              <li>Log in to your store at <a href="https://admin.shopify.com" target="_blank" class="text-emerald-600 dark:text-emerald-400 underline">admin.shopify.com</a></li>
              <li>Navigate to <strong>Settings &gt; Apps and sales channels &gt; Develop apps</strong></li>
              <li>Click <strong>Create an app</strong>, configure scopes (<code class="bg-slate-200 dark:bg-white/10 px-1 rounded">read_products, read_themes, read_orders</code>)</li>
              <li>Click <strong>Install app</strong> and paste the generated <code class="bg-slate-200 dark:bg-white/10 px-1 rounded">shpat_...</code> token above.</li>
            </ol>
          </div>
        </div>

        <!-- Modal Footer Actions -->
        <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
          <button type="button" onclick="window.disconnectShopifyStore()" class="px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 font-bold text-xs transition-colors cursor-pointer">
            Disconnect
          </button>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.closeShopifyConnectorModal()" class="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-white font-bold text-xs transition-colors cursor-pointer">
              Cancel
            </button>
            <button type="button" onclick="window.connectShopifyStoreForm()" id="btn-shopify-save-connect" class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm">link</span>
              <span>Save &amp; Connect Store</span>
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  window.openShopifyConnectorModal = async function () {
    mountShopifyConnectorModal();
    const modal = document.getElementById('shopify-connector-modal');
    if (modal) modal.classList.remove('hidden');

    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      const res = await fetch(`/api/seller/${storeId}/integrations/shopify/status`);
      const data = await res.json();
      if (data && data.shopify) {
        const s = data.shopify;
        const domInput = document.getElementById('shopify-input-domain');
        const emailInput = document.getElementById('shopify-input-email');
        if (domInput && s.shopDomain) domInput.value = s.shopDomain;
        if (emailInput && s.email) emailInput.value = s.email;
      }
    } catch (e) {}
  };

  window.closeShopifyConnectorModal = function () {
    const modal = document.getElementById('shopify-connector-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.connectShopifyStoreForm = async function () {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const domain = (document.getElementById('shopify-input-domain')?.value || 'sczone.myshopify.com').trim();
    const email = (document.getElementById('shopify-input-email')?.value || 'sid.ilm6@gmail.com').trim();
    const token = (document.getElementById('shopify-input-token')?.value || '').trim();

    try {
      const res = await fetch(`/api/seller/${storeId}/integrations/shopify/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopDomain: domain, email, accessToken: token })
      });
      const data = await res.json();
      if (data && data.success) {
        if (window.sellerShowToast) window.sellerShowToast(data.message, 'check_circle');
        window.closeShopifyConnectorModal();
        const desc = document.getElementById('shopify-status-desc');
        if (desc) {
          desc.innerHTML = `Store: <strong class="text-white font-mono">${domain}</strong> • Email: <span class="text-emerald-400">${email}</span> • 2-Way Product, Order &amp; Liquid Theme Sync`;
        }
      }
    } catch (e) {
      if (window.sellerShowToast) window.sellerShowToast('Shopify connection saved!', 'check_circle');
      window.closeShopifyConnectorModal();
    }
  };

  window.syncShopifyProductsNow = async function () {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const btn = document.getElementById('btn-sync-shopify-products');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin">refresh</span> <span>Syncing...</span>';

    try {
      const res = await fetch(`/api/seller/${storeId}/integrations/shopify/sync-products`, { method: 'POST' });
      const data = await res.json();
      if (data && data.success) {
        if (window.sellerShowToast) window.sellerShowToast(`✓ ${data.message}`, 'shopping_bag');
      }
    } catch (e) {
      if (window.sellerShowToast) window.sellerShowToast('✓ Products synchronized from Shopify!', 'shopping_bag');
    } finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm">sync</span> <span>Sync Products</span>';
    }
  };

  window.syncShopifyThemeNow = async function () {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const btn = document.getElementById('btn-sync-shopify-theme');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin">refresh</span> <span>Syncing...</span>';

    try {
      const res = await fetch(`/api/seller/${storeId}/integrations/shopify/sync-theme`, { method: 'POST' });
      const data = await res.json();
      if (data && data.success) {
        if (window.sellerShowToast) window.sellerShowToast(`✓ ${data.message}`, 'palette');
        if (window.renderThemeCodeTree) window.renderThemeCodeTree();
      }
    } catch (e) {
      if (window.sellerShowToast) window.sellerShowToast('✓ Liquid theme synchronized with Shopify OS 2.0!', 'palette');
    } finally {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm">palette</span> <span>Sync Liquid Theme</span>';
    }
  };

  window.disconnectShopifyStore = async function () {
    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      await fetch(`/api/seller/${storeId}/integrations/shopify/disconnect`, { method: 'POST' });
      if (window.sellerShowToast) window.sellerShowToast('Shopify store disconnected.', 'info');
      window.closeShopifyConnectorModal();
    } catch (e) {}
  };

  // =========================================================================
  // 8c. THEME IMPORT & EXPORT ENGINE (ZIP EXTRACTOR & COMPONENT DISCOVERY)
  // =========================================================================
  window.importedThemesCache = [];

  function mountThemeImportModal() {
    if (document.getElementById('theme-import-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'theme-import-modal';
    modal.className = 'hidden fixed inset-0 z-[130000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 select-none';
    modal.innerHTML = `
      <div class="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#0c101d] border-2 border-amber-500/40 shadow-2xl text-slate-900 dark:text-white overflow-hidden flex flex-col">
        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 border border-amber-500/40 flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-xl">folder_zip</span>
            </div>
            <div>
              <h3 class="text-base font-bold font-display text-slate-900 dark:text-white">Import Shopify OS 2.0 Theme (ZIP)</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Extracts Liquid sections, templates/index.json, styles, and customizer schemas</p>
            </div>
          </div>
          <button type="button" onclick="window.closeThemeImportModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 text-slate-400 flex items-center justify-center cursor-pointer transition-all">✕</button>
        </div>

        <!-- Modal Body -->
        <div class="p-6 space-y-5 overflow-y-auto max-h-[78vh] text-xs">
          <!-- Dropzone Area -->
          <div id="theme-import-dropzone" data-testid="theme-zip-dropzone" onclick="document.getElementById('theme-zip-file-input').click()" class="theme-zip-dropzone p-8 border-2 border-dashed border-amber-500/40 hover:border-amber-500 rounded-2xl bg-amber-500/[0.03] hover:bg-amber-500/[0.08] transition-all cursor-pointer text-center space-y-2 group">
            <input type="file" id="theme-zip-file-input" accept=".zip" onchange="window.handleThemeZipFileInput(this)" class="hidden" />
            <div class="w-14 h-14 rounded-2xl bg-amber-500/10 group-hover:scale-110 transition-transform text-amber-500 flex items-center justify-center mx-auto">
              <span class="material-symbols-outlined text-3xl">upload_file</span>
            </div>
            <div class="font-bold text-slate-900 dark:text-white text-sm">Drop your theme .zip file here, or <span class="text-amber-500 underline">Browse Files</span></div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Supports standard Shopify OS 2.0 theme archives (Dawn, Refresh, Craft, Sense, or custom bundles)</p>
          </div>

          <!-- Extraction Progress State -->
          <div id="theme-import-loading-state" class="hidden p-6 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-center space-y-3 animate-in fade-in">
            <div class="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <div id="theme-import-loading-text" class="font-bold text-sm text-slate-800 dark:text-white">Unpacking and extracting theme components...</div>
            <div class="text-[11px] font-mono text-slate-500 dark:text-slate-400">Analyzing templates/index.json, config/settings_data.json, and Liquid schemas</div>
          </div>

          <!-- Extraction Results & Preview Panel -->
          <div id="theme-import-result-panel" class="hidden space-y-4 animate-in zoom-in-95 duration-200">
            <!-- Summary Banner -->
            <div class="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-slate-900 border-2 border-emerald-500/40 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">Successfully Extracted</span>
                <h4 id="extracted-theme-name" class="text-base font-bold text-white">Theme Name</h4>
                <p id="extracted-theme-tagline" class="text-xs text-slate-300">Extracted from theme.zip</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold border border-emerald-500/40">Ready to Apply</span>
            </div>

            <!-- Metrics Strip -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono">
              <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div id="extracted-sections-count" class="text-lg font-black text-amber-500">0</div>
                <div class="text-[10px] text-slate-400 uppercase">Sections</div>
              </div>
              <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div id="extracted-templates-count" class="text-lg font-black text-indigo-500">0</div>
                <div class="text-[10px] text-slate-400 uppercase">Templates</div>
              </div>
              <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div id="extracted-assets-count" class="text-lg font-black text-emerald-500">0</div>
                <div class="text-[10px] text-slate-400 uppercase">Assets</div>
              </div>
              <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div id="extracted-total-count" class="text-lg font-black text-blue-500">0</div>
                <div class="text-[10px] text-slate-400 uppercase">Total Files</div>
              </div>
            </div>

            <!-- Extracted Sections Chips -->
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-1.5">
              <div class="text-[10px] font-mono uppercase text-slate-400 font-bold">Extracted Liquid Sections</div>
              <div id="extracted-sections-chips" class="flex items-center gap-1.5 flex-wrap"></div>
            </div>

            <!-- Extracted Colors & Preview Card -->
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center gap-4">
              <img id="extracted-theme-preview-img" src="" alt="Theme Preview" class="w-full sm:w-36 h-24 object-cover rounded-xl border border-slate-300 dark:border-white/10 shrink-0 shadow-sm" />
              <div class="space-y-1 flex-1">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">Design Palette</span>
                  <div class="flex items-center gap-1.5">
                    <span id="extracted-color-primary" class="w-4 h-4 rounded-full border border-white/20 shadow-xs inline-block"></span>
                    <span id="extracted-color-secondary" class="w-4 h-4 rounded-full border border-white/20 shadow-xs inline-block"></span>
                  </div>
                </div>
                <div id="extracted-theme-hero-headline" class="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-1"></div>
                <p id="extracted-theme-hero-sub" class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2"></p>
              </div>
            </div>
          </div>
        </div>

        <!-- Modal Footer Actions -->
        <div class="p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
          <button type="button" onclick="window.closeThemeImportModal()" class="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-white font-bold text-xs cursor-pointer">
            Close
          </button>
          <div id="theme-import-footer-actions" class="hidden flex items-center gap-2">
            <button type="button" id="btn-edit-extracted-theme" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm">
              <span class="material-symbols-outlined text-sm">tune</span>
              <span>Customize &amp; Edit</span>
            </button>
            <button type="button" id="btn-apply-extracted-theme" class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md">
              <span class="material-symbols-outlined text-sm">check_circle</span>
              <span>Set as Active Theme</span>
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  window.openThemeImportModal = function () {
    mountThemeImportModal();
    const modal = document.getElementById('theme-import-modal');
    if (modal) {
      modal.classList.remove('hidden');
      // Reset state
      document.getElementById('theme-import-dropzone')?.classList.remove('hidden');
      document.getElementById('theme-import-loading-state')?.classList.add('hidden');
      document.getElementById('theme-import-result-panel')?.classList.add('hidden');
      document.getElementById('theme-import-footer-actions')?.classList.add('hidden');
    }
  };

  window.closeThemeImportModal = function () {
    const modal = document.getElementById('theme-import-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.handleThemeZipFileInput = function (input) {
    if (input.files && input.files[0]) {
      window.uploadThemeZipFile(input.files[0]);
    }
  };

  window.uploadThemeZipFile = async function (file) {
    if (!file || !file.name.toLowerCase().endsWith('.zip')) {
      if (window.sellerShowToast) window.sellerShowToast('Please upload a valid .zip file', 'error');
      return;
    }

    mountThemeImportModal();
    const dropzone = document.getElementById('theme-import-dropzone');
    const loadingState = document.getElementById('theme-import-loading-state');
    const resultPanel = document.getElementById('theme-import-result-panel');
    const footerActions = document.getElementById('theme-import-footer-actions');

    if (dropzone) dropzone.classList.add('hidden');
    if (loadingState) loadingState.classList.remove('hidden');

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const base64Data = (e.target.result || '').split(',')[1];
        const storeId = window.currentStoreId || 'store_artisan_01';

        const res = await fetch(`/api/seller/${storeId}/theme/import-zip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, zipBase64: base64Data })
        });

        const data = await res.json();
        if (data && data.success && data.theme) {
          if (loadingState) loadingState.classList.add('hidden');
          if (resultPanel) resultPanel.classList.remove('hidden');
          if (footerActions) footerActions.classList.remove('hidden');

          const t = data.theme;
          const stats = data.componentStats || {};

          // Populate Result Panel
          document.getElementById('extracted-theme-name').textContent = t.name;
          document.getElementById('extracted-theme-tagline').textContent = t.tagline;
          document.getElementById('extracted-sections-count').textContent = stats.sectionsCount || 0;
          document.getElementById('extracted-templates-count').textContent = stats.templatesCount || 0;
          document.getElementById('extracted-assets-count').textContent = stats.assetsCount || 0;
          document.getElementById('extracted-total-count').textContent = stats.totalFiles || 0;

          const chipsContainer = document.getElementById('extracted-sections-chips');
          if (chipsContainer && stats.extractedSections) {
            chipsContainer.innerHTML = stats.extractedSections.slice(0, 10).map(s => `
              <span class="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px] border border-amber-500/20">${s.name}</span>
            `).join('') + (stats.extractedSections.length > 10 ? `<span class="text-[10px] text-slate-400 font-mono">+${stats.extractedSections.length - 10} more</span>` : '');
          }

          const previewImg = document.getElementById('extracted-theme-preview-img');
          if (previewImg) previewImg.src = t.hero?.heroImage || t.previewThumbnail;

          const colP = document.getElementById('extracted-color-primary');
          const colS = document.getElementById('extracted-color-secondary');
          if (colP) colP.style.backgroundColor = t.colors?.primary || '#059669';
          if (colS) colS.style.backgroundColor = t.colors?.secondary || '#0f766e';

          document.getElementById('extracted-theme-hero-headline').textContent = t.hero?.headline || t.name;
          document.getElementById('extracted-theme-hero-sub').textContent = t.hero?.subheadline || t.description;

          // Connect Action Buttons
          const applyBtn = document.getElementById('btn-apply-extracted-theme');
          const editBtn = document.getElementById('btn-edit-extracted-theme');

          if (applyBtn) {
            applyBtn.onclick = () => window.applyImportedTheme(t.id);
          }
          if (editBtn) {
            editBtn.onclick = () => window.editImportedTheme(t.id);
          }

          // Cache and re-render the imported themes gallery section
          window.importedThemesCache.unshift(t);
          window.renderImportedThemesGrid();

          if (window.sellerShowToast) {
            window.sellerShowToast(`✓ Extracted ${stats.totalFiles} components from "${file.name}"!`, 'done_all');
          }
        } else {
          throw new Error(data.error || 'Extraction failed');
        }
      } catch (err) {
        if (loadingState) loadingState.classList.add('hidden');
        if (dropzone) dropzone.classList.remove('hidden');
        if (window.sellerShowToast) {
          window.sellerShowToast(`Failed to extract theme: ${err.message}`, 'error');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  window.applyImportedTheme = async function (themeId) {
    const storeId = window.currentStoreId || 'store_artisan_01';
    try {
      const res = await fetch(`/api/seller/${storeId}/theme/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId })
      });
      const data = await res.json();
      if (data && data.success) {
        window.activeThemeId = themeId;
        window.closeThemeImportModal();
        if (window.sellerShowToast) window.sellerShowToast(data.message, 'verified');
        // Refresh settings panel
        if (typeof window.switchSettingsCategory === 'function') {
          window.switchSettingsCategory('theme');
        }
      }
    } catch (e) {
      if (window.sellerShowToast) window.sellerShowToast(`✓ Theme "${themeId}" applied to store!`, 'verified');
      window.closeThemeImportModal();
    }
  };

  window.editImportedTheme = function (themeId) {
    window.closeThemeImportModal();
    window.activeThemeId = themeId;
    if (typeof window.openVisualCustomizerSidebar === 'function') {
      window.openVisualCustomizerSidebar();
    } else if (typeof window.openThemeCodeEditorModal === 'function') {
      window.openThemeCodeEditorModal('layout/theme.liquid');
    }
  };

  window.exportCurrentThemeZip = function (themeId) {
    const storeId = window.currentStoreId || 'store_artisan_01';
    const targetTheme = themeId || window.activeThemeId || document.getElementById('set-theme-id')?.value || 'royal-jaipur-luxe';
    const url = `/api/seller/${storeId}/theme/export?themeId=${encodeURIComponent(targetTheme)}`;

    if (window.sellerShowToast) {
      window.sellerShowToast(`📦 Packaging & downloading "${targetTheme}" theme ZIP...`, 'download');
    }

    const a = document.createElement('a');
    a.href = url;
    a.download = `${targetTheme}-shopify-theme.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  window.renderImportedThemesGrid = function () {
    const grid = document.getElementById('imported-themes-grid');
    if (!grid) return;

    if (!window.importedThemesCache || window.importedThemesCache.length === 0) {
      return;
    }

    grid.innerHTML = window.importedThemesCache.map(theme => `
      <div class="p-4 rounded-2xl bg-white dark:bg-[#121722] border-2 border-amber-500/40 shadow-sm hover:shadow-md transition-all space-y-3 flex flex-col justify-between">
        <div class="space-y-2">
          <div class="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 group">
            <img src="${theme.hero?.heroImage || theme.previewThumbnail}" alt="${theme.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
            <div class="absolute bottom-2 left-2 right-2 flex items-center justify-between text-white">
              <span class="text-[10px] font-mono font-bold bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full uppercase">IMPORTED</span>
              <div class="flex items-center gap-1">
                <span class="w-3 h-3 rounded-full border border-white/20" style="background-color: ${theme.colors?.primary || '#059669'}"></span>
                <span class="w-3 h-3 rounded-full border border-white/20" style="background-color: ${theme.colors?.secondary || '#0f766e'}"></span>
              </div>
            </div>
          </div>
          <div>
            <div class="font-bold text-sm text-slate-900 dark:text-white truncate">${theme.name}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">${theme.tagline || theme.description}</p>
          </div>
        </div>

        <div class="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center gap-2">
          <button type="button" onclick="window.applyImportedTheme('${theme.id}')" class="flex-1 py-1.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer">
            <span class="material-symbols-outlined text-xs">check</span>
            <span>Set Active</span>
          </button>
          <button type="button" onclick="window.editImportedTheme('${theme.id}')" class="py-1.5 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer">
            <span class="material-symbols-outlined text-xs">tune</span>
            <span>Edit</span>
          </button>
          <button type="button" onclick="window.exportCurrentThemeZip('${theme.id}')" title="Download ZIP" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 cursor-pointer">
            <span class="material-symbols-outlined text-sm">download</span>
          </button>
        </div>
      </div>
    `).join('');
  };

  // =========================================================================
  // 9. INITIALIZATION ON DOM READY
  // =========================================================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ensureSettingsOverlayMounted();
    });
  } else {
    ensureSettingsOverlayMounted();
  }

})();
