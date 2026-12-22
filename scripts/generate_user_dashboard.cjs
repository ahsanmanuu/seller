const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'stitch-designs', 'storefront_home.html');
const storeHtml = fs.readFileSync(storePath, 'utf8');

// 1. Extract portal tabs HTML
const startTabsIdx = storeHtml.indexOf('<!-- TAB 1: MY ORDERS & LIVE TRACKING');
const endTabsIdx = storeHtml.indexOf('<!-- MODAL 1: ADDRESS MODAL', startTabsIdx);
let portalTabsHtml = storeHtml.substring(startTabsIdx, endTabsIdx);

// 2. Extract portal modals HTML
const startModalsIdx = storeHtml.indexOf('<!-- MODAL 1: ADDRESS MODAL');
const endModalsIdx = storeHtml.indexOf('<!-- ========================================================================= -->\n<!-- 4. CLIENT-SIDE CUSTOMER PORTAL REACTIVE CONTROLLER SCRIPT -->');
let portalModalsHtml = storeHtml.substring(startModalsIdx, endModalsIdx);

// Build the complete user_dashboard.html
const dashboardHtml = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8">
  <meta content="width=device-width, initial-scale=1.0" name="viewport">
  <title>SellerHub — Sovereign Buyer Portal & Customer Dashboard</title>
  
  <!-- Modern Typographic Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Sora:wght@400;600;700;800&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap" rel="stylesheet">
  
  <!-- Tailwind CSS CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'Geist', 'sans-serif'],
            display: ['"Sora"', 'Outfit', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'monospace'],
          },
          colors: {
            primary: {
              DEFAULT: '#10b981',
              container: '#064e3b',
              fixed: '#34d399',
            },
            surface: {
              DEFAULT: '#0f172a',
              container: '#1e293b',
              'container-low': '#131d31',
              'container-high': '#24334d',
              'container-lowest': '#090d16',
            },
            'on-surface': '#f8fafc',
            'on-surface-variant': '#94a3b8',
            'outline-variant': '#334155',
            'tertiary': '#f59e0b',
          }
        }
      }
    }
  </script>

  <style>
    :root {
      --bg-page: #F8FAFC;
      --bg-surface: #FFFFFF;
      --bg-surface-elevated: #F1F5F9;
      --text-heading: #0F172A;
      --text-body: #334155;
      --text-muted: #64748B;
      --border-subtle: rgba(0, 0, 0, 0.08);
      --border-card: rgba(0, 0, 0, 0.12);
      --card-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.06);
    }

    html.dark {
      --bg-page: #090D16;
      --bg-surface: #121624;
      --bg-surface-elevated: #1A2035;
      --text-heading: #FFFFFF;
      --text-body: #E2E8F0;
      --text-muted: #94A3B8;
      --border-subtle: rgba(255, 255, 255, 0.08);
      --border-card: rgba(255, 255, 255, 0.12);
      --card-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.8);
    }

    body {
      background-color: var(--bg-page);
      color: var(--text-body);
      font-family: 'Plus Jakarta Sans', sans-serif;
      min-height: 100vh;
    }

    .text-justify-pro {
      text-align: justify !important;
      text-justify: inter-word !important;
    }

    .material-symbols-outlined {
      font-family: 'Material Symbols Outlined' !important;
      font-weight: normal;
      font-style: normal;
      line-height: 1;
      display: inline-block;
      white-space: nowrap;
      word-wrap: normal;
      direction: ltr;
      -webkit-font-feature-settings: 'liga';
      -webkit-font-smoothing: antialiased;
    }

    .theme-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-card);
      box-shadow: var(--card-shadow);
    }

    .theme-elevated {
      background-color: var(--bg-surface-elevated);
      border: 1px solid var(--border-subtle);
    }

    .theme-heading { color: var(--text-heading); }
    .theme-body { color: var(--text-body); }
    .theme-muted { color: var(--text-muted); }

    @media print {
      body * { visibility: hidden; }
      #invoice-printable, #invoice-printable * { visibility: visible; }
      #invoice-printable {
        position: absolute; left: 0; top: 0; width: 100%;
        background: white !important; color: black !important; padding: 20px;
      }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body class="flex flex-col min-h-screen text-on-surface bg-[#090D16]">

  <!-- TOP HEADER NAVIGATION (PRO COMMAND CAPSULE) -->
  <header class="sticky top-0 z-40 w-full bg-[#090D16]/90 backdrop-blur-xl border-b border-white/10 no-print">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
      
      <!-- Brand Logo -->
      <div class="flex items-center gap-3">
        <a href="/" class="flex items-center gap-2.5 group">
          <div class="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <img src="/static/sellerz-logo.jpeg" alt="Sellerz" class="h-7 w-auto max-w-[130px] object-contain">
          </div>
          <div>
            <span class="font-display text-xl font-extrabold tracking-tight text-white">SellerHub</span>
            <span class="hidden sm:inline-block ml-2 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Buyer Dashboard</span>
          </div>
        </a>
      </div>

      <!-- Center Nav Links -->
      <nav class="hidden md:flex items-center gap-5 text-xs font-semibold">
        <a href="/" class="text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base notranslate" translate="no">home</span> Home
        </a>
        <a href="/store/artisancrafts" class="text-emerald-400 hover:text-emerald-300 font-bold transition-colors flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
          <span class="material-symbols-outlined text-base notranslate" translate="no">storefront</span> Store Catalog
        </a>
        <a href="/store-ranking" class="text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base notranslate" translate="no">trophy</span> Leaderboard
        </a>
        <a href="/registered-stores" class="text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base notranslate" translate="no">store</span> All Stores
        </a>
      </nav>

      <!-- Right Customer Controls -->
      <div class="flex items-center gap-3">
        <!-- Theme Toggle -->
        <button onclick="window.toggleTheme()" aria-label="Toggle Theme" class="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all cursor-pointer text-slate-300">
          <span class="material-symbols-outlined text-lg notranslate" id="theme-icon" translate="no">light_mode</span>
        </button>

        <!-- Customer Identity Dropdown Capsule -->
        <div class="relative">
          <button onclick="window.toggleCustomerProfileDropdown(event)" id="customer-profile-trigger" class="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all cursor-pointer">
            <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-black font-bold text-xs shadow" id="customer-nav-avatar">
              U
            </div>
            <div class="hidden sm:block text-left">
              <div class="text-xs font-bold text-white leading-tight" id="customer-nav-name">Guest Buyer</div>
              <div class="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span id="customer-nav-tier">Verified Buyer</span>
              </div>
            </div>
            <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">expand_more</span>
          </button>

          <!-- Customer Profile Dropdown Menu -->
          <div id="customer-profile-dropdown" class="hidden absolute right-0 mt-2 w-64 rounded-2xl bg-[#121624] border border-white/15 shadow-2xl p-2.5 z-50 animate-fade-in text-xs space-y-1">
            <div class="px-3 py-2 border-b border-white/10">
              <div class="font-bold text-white text-xs truncate" id="dropdown-customer-name">Guest Buyer</div>
              <div class="text-[11px] text-slate-400 font-mono truncate" id="dropdown-customer-email">buyer@example.com</div>
              <span class="inline-block mt-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30" id="dropdown-customer-tier">SOVEREIGN_GOLD</span>
            </div>

            <div class="py-1 space-y-0.5">
              <button onclick="window.switchCustomerView('orders')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">receipt_long</span>
                <span class="flex-1 font-semibold">My Orders &amp; Tracking</span>
              </button>
              <button onclick="window.switchCustomerView('tickets')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-amber-400 notranslate" translate="no">support_agent</span>
                <span class="flex-1 font-semibold">Support &amp; Tickets</span>
              </button>
              <button onclick="window.switchCustomerView('warranty')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-cyan-400 notranslate" translate="no">verified_user</span>
                <span class="flex-1 font-semibold">Warranty &amp; Authenticity</span>
              </button>
              <button onclick="window.switchCustomerView('profile')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-indigo-400 notranslate" translate="no">settings</span>
                <span class="flex-1 font-semibold">Profile &amp; Password</span>
              </button>
              <button onclick="window.switchCustomerView('wallet')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">account_balance_wallet</span>
                <span class="flex-1 font-semibold">Wallet &amp; Transactions</span>
              </button>
              <button onclick="window.switchCustomerView('feedback')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-amber-400 notranslate" translate="no">reviews</span>
                <span class="flex-1 font-semibold">Reviews &amp; Feedback</span>
              </button>
              <button onclick="window.switchCustomerView('addresses')" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer">
                <span class="material-symbols-outlined text-sm text-teal-400 notranslate" translate="no">home_pin</span>
                <span class="flex-1 font-semibold">Address Book (Save/Edit/Del)</span>
              </button>
            </div>

            <div class="pt-1.5 border-t border-white/10 space-y-0.5">
              <a href="/store/artisancrafts" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-all text-left font-bold cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
                <span>Return to Storefront</span>
              </a>
              <button onclick="window.handleBuyerLogout()" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-all text-left font-bold cursor-pointer">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">logout</span>
                <span>Sign Out / Logout</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Prominent Logout Button -->
        <button onclick="window.handleBuyerLogout()" id="header-logout-btn" title="Sign out of buyer account" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">logout</span>
          <span class="hidden sm:inline">Logout</span>
        </button>
      </div>

    </div>
  </header>

  <!-- SUBBAR: 7 HORIZONTAL PORTAL TABS -->
  <div class="sticky top-16 z-30 w-full bg-[#121624]/95 backdrop-blur-md border-b border-white/10 no-print py-2.5 px-4 sm:px-6 lg:px-8">
    <div class="max-w-7xl mx-auto flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
      <div class="flex items-center gap-2 shrink-0">
        <button onclick="window.switchCustomerView('orders')" id="tab-btn-orders" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">local_shipping</span>
          <span>My Orders</span>
        </button>
        <button onclick="window.switchCustomerView('tickets')" id="tab-btn-tickets" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">support_agent</span>
          <span>Support &amp; Tickets</span>
        </button>
        <button onclick="window.switchCustomerView('warranty')" id="tab-btn-warranty" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">verified_user</span>
          <span>Warranty Vault</span>
        </button>
        <button onclick="window.switchCustomerView('profile')" id="tab-btn-profile" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">settings</span>
          <span>Profile &amp; Password</span>
        </button>
        <button onclick="window.switchCustomerView('wallet')" id="tab-btn-wallet" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">account_balance_wallet</span>
          <span>Wallet &amp; Rewards</span>
        </button>
        <button onclick="window.switchCustomerView('feedback')" id="tab-btn-feedback" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">reviews</span>
          <span>Reviews</span>
        </button>
        <button onclick="window.switchCustomerView('addresses')" id="tab-btn-addresses" class="portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">home_pin</span>
          <span>Address Book</span>
        </button>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <a href="/store/artisancrafts" class="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
          <span class="hidden sm:inline">Storefront</span>
        </a>
      </div>
    </div>
  </div>

  <!-- MAIN DASHBOARD VIEWPORT -->
  <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
    
    <!-- 1. DYNAMIC ORDER CELEBRATION CARD (Displayed on new checkout) -->
    <div id="order-celebration-banner" class="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white shadow-2xl">
      <div class="absolute -right-8 -bottom-8 opacity-15">
        <span class="material-symbols-outlined text-[180px] notranslate" translate="no">verified</span>
      </div>
      <div class="relative z-10 max-w-3xl space-y-4 text-left">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-bold tracking-wide uppercase">
          <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
          <span>Payment Verified • 0% Platform Commission Sovereign Settlement</span>
        </div>
        <h1 class="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
          🎉 Congratulations, <span id="celebrate-buyer-name">Valued Customer</span>!
        </h1>
        <p class="text-sm sm:text-base text-emerald-50 leading-relaxed text-justify-pro" id="celebrate-summary-text">
          Your direct handcrafted order from India's #1 Ranked D2C Brand <strong class="underline decoration-white/40" id="celebrate-store-name">ArtisanCrafts by Priya</strong> has been confirmed and verified. Direct settlement was processed with zero middleman deductions, ensuring maximum earnings reach our master artisans.
        </p>
        <div class="flex flex-wrap items-center gap-3 pt-2">
          <a href="#tracking-section" onclick="window.switchCustomerView('orders')" class="px-5 py-2.5 rounded-xl font-bold text-xs bg-white text-emerald-900 hover:bg-emerald-50 transition-all flex items-center gap-2 shadow-lg">
            <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
            <span>Live Air Cargo Tracking</span>
          </a>
          <button onclick="window.openInvoiceModal()" class="px-5 py-2.5 rounded-xl font-bold text-xs bg-white/20 hover:bg-white/30 backdrop-blur-md text-white transition-all flex items-center gap-2 border border-white/30 cursor-pointer">
            <span class="material-symbols-outlined text-base notranslate" translate="no">receipt_long</span>
            <span>Download GST Tax Invoice</span>
          </button>
          <a id="celebrate-whatsapp-link" href="https://wa.me/919876543210" target="_blank" class="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-500/40 hover:bg-emerald-500/60 backdrop-blur-md text-white transition-all flex items-center gap-1.5 border border-white/20">
            <span class="material-symbols-outlined text-base notranslate" translate="no">chat</span>
            <span>Direct WhatsApp Artisan</span>
          </a>
        </div>
      </div>
    </div>

    <!-- RENDER ALL 7 CUSTOMER PORTAL TABS -->
    ${portalTabsHtml}

  </main>

  <!-- FOOTER -->
  <footer class="mt-auto border-t border-white/10 py-6 px-4 sm:px-8 text-center text-xs text-slate-400 no-print">
    <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
      <div>
        SellerHub Sovereign Commerce Engine • 0% Middleman Take Rate • Direct Merchant Payouts
      </div>
      <div class="flex items-center gap-4">
        <a href="/" class="hover:text-white">Home</a>
        <a href="/store/artisancrafts" class="hover:text-white">Storefront</a>
        <a href="/store-ranking" class="hover:text-white">Leaderboard</a>
        <a href="/registered-stores" class="hover:text-white">Stores Directory</a>
      </div>
    </div>
  </footer>

  <!-- RENDER ALL CUSTOMER PORTAL MODALS -->
  ${portalModalsHtml}

  <!-- TOAST NOTIFICATION -->
  <div id="store-toast" class="fixed top-20 right-6 z-50 transform -translate-y-16 opacity-0 transition-all duration-300 pointer-events-none">
    <div class="bg-[#1e293b] border border-emerald-500 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3">
      <span class="material-symbols-outlined text-emerald-400 text-xl notranslate" translate="no">check_circle</span>
      <div>
        <div id="store-toast-title" class="font-bold text-sm text-emerald-400">Notification</div>
        <div id="store-toast-desc" class="text-xs text-slate-300">Action completed.</div>
      </div>
    </div>
  </div>

  <div id="toast" class="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-[#1e293b] shadow-2xl border border-white/10 text-xs font-semibold text-white flex items-center gap-2 transform translate-y-20 opacity-0 transition-all duration-300">
    <span class="material-symbols-outlined text-emerald-400 text-lg notranslate" id="toast-icon" translate="no">check_circle</span>
    <span id="toast-msg">Action completed</span>
  </div>

  <!-- CLIENT-SIDE APPLICATION CONTROLLER -->
  <script>
    // 1. THEME MANAGER
    window.toggleTheme = function() {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('sellerhub_theme', isDark ? 'dark' : 'light');
      updateThemeIcon(isDark);
    };

    function initTheme() {
      const saved = localStorage.getItem('sellerhub_theme');
      if (saved === 'light') {
        document.documentElement.classList.remove('dark');
        updateThemeIcon(false);
      } else {
        document.documentElement.classList.add('dark');
        updateThemeIcon(true);
      }
    }

    function updateThemeIcon(isDark) {
      const icon = document.getElementById('theme-icon');
      if (icon) icon.textContent = isDark ? 'light_mode' : 'dark_mode';
    }

    // 2. TOAST HELPERS
    window.showToast = function(msg, iconName = 'check_circle', isError = false) {
      const toast = document.getElementById('toast');
      const toastMsg = document.getElementById('toast-msg');
      const toastIcon = document.getElementById('toast-icon');
      if (!toast || !toastMsg) return;

      toastMsg.textContent = msg;
      if (toastIcon) {
        toastIcon.textContent = iconName;
        toastIcon.className = \`material-symbols-outlined text-lg notranslate \${isError ? 'text-rose-500' : 'text-emerald-500'}\`;
      }
      toast.classList.remove('translate-y-20', 'opacity-0');
      setTimeout(() => {
        toast.classList.add('translate-y-20', 'opacity-0');
      }, 3500);
    };

    window.showSovereignToast = function(title, desc) {
      const toast = document.getElementById('store-toast');
      const tTitle = document.getElementById('store-toast-title');
      const tDesc = document.getElementById('store-toast-desc');
      if (toast && tTitle && tDesc) {
        tTitle.textContent = title;
        tDesc.textContent = desc;
        toast.classList.remove('-translate-y-16', 'opacity-0');
        toast.classList.add('translate-y-0', 'opacity-100');
        setTimeout(() => {
          toast.classList.remove('translate-y-0', 'opacity-100');
          toast.classList.add('-translate-y-16', 'opacity-0');
        }, 3000);
      }
    };

    // 3. DROPDOWN TOGGLER
    window.toggleCustomerProfileDropdown = function(e) {
      if (e) e.stopPropagation();
      const dd = document.getElementById('customer-profile-dropdown');
      if (dd) dd.classList.toggle('hidden');
    };

    document.addEventListener('click', (e) => {
      const dd = document.getElementById('customer-profile-dropdown');
      const trigger = document.getElementById('customer-profile-trigger');
      if (dd && !dd.contains(e.target) && trigger && !trigger.contains(e.target)) {
        dd.classList.add('hidden');
      }
    });

    // 4. BUYER LOGOUT HANDLER (CLEARS SESSION, ALERTS, & REDIRECTS TO /)
    window.handleBuyerLogout = function() {
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_latest_order_id');
      window.showToast('Logged out of buyer portal', 'logout');
      setTimeout(() => {
        window.location.href = '/';
      }, 700);
    };

    // 5. INVOICE UTILITIES
    window.openInvoiceModal = function() {
      const modal = document.getElementById('customer-invoice-modal') || document.getElementById('invoice-modal');
      if (modal) modal.classList.remove('hidden');
    };

    window.closeInvoiceModal = function() {
      const modal = document.getElementById('customer-invoice-modal') || document.getElementById('invoice-modal');
      if (modal) modal.classList.add('hidden');
    };

    window.printInvoice = function() {
      window.print();
    };

    // 6. REACTIVE PORTAL CONTROLLER SCRIPT
    // Global Portal State
    window.portalData = {
      customer: {
        name: "Ananya Deshmukh",
        email: "ananya.deshmukh@craftindia.in",
        phone: "+91 98290 12345",
        loyaltyTier: "SOVEREIGN_GOLD"
      },
      addresses: [],
      tickets: [],
      warranties: [],
      wallet: { balance: 1450, cashbackEarned: 850, loyaltyTier: "SOVEREIGN_GOLD" },
      transactions: [],
      reviews: [],
      feedbackMetrics: {}
    };

    // Indian Pincode Directory for Auto-Lookup
    const PINCODE_MAP = {
      '302001': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur Air Logistics' },
      '302003': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur Air Logistics' },
      '302017': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur Air Logistics' },
      '400001': { city: 'Mumbai', state: 'Maharashtra', hub: 'Mumbai Central Air Hub' },
      '400050': { city: 'Mumbai', state: 'Maharashtra', hub: 'Mumbai Suburban Hub' },
      '110001': { city: 'New Delhi', state: 'Delhi', hub: 'Delhi North Hub' },
      '110016': { city: 'New Delhi', state: 'Delhi', hub: 'Delhi South Hub' },
      '560001': { city: 'Bengaluru', state: 'Karnataka', hub: 'Bengaluru Electronic Hub' },
      '600001': { city: 'Chennai', state: 'Tamil Nadu', hub: 'Chennai Coastal Cargo' },
      '700001': { city: 'Kolkata', state: 'West Bengal', hub: 'Kolkata Eastern Cargo' }
    };

    window.lookupPincode = function(pin) {
      const clean = (pin || '').trim();
      const statusEl = document.getElementById('pincode-status-text');
      if (clean.length === 6) {
        const match = PINCODE_MAP[clean];
        if (match) {
          document.getElementById('address-modal-city').value = match.city;
          document.getElementById('address-modal-state').value = match.state;
          if (statusEl) statusEl.textContent = '✓ ' + match.city + ', ' + match.state + ' (' + match.hub + ')';
        } else {
          if (statusEl) statusEl.textContent = 'Valid 6-digit postal code';
        }
      } else {
        if (statusEl) statusEl.textContent = '';
      }
    };

    // Logout / Switch Account Handler
    window.handleStorefrontLogout = function() {
      window.handleBuyerLogout();
    };

    // 1. Switch View: Between 7 Customer Views
    window.switchCustomerView = function(viewName) {
      const dropdown = document.getElementById('customer-profile-dropdown');
      if (dropdown) dropdown.classList.add('hidden');

      // Update active tab buttons
      document.querySelectorAll('.portal-nav-tab').forEach(btn => {
        btn.className = 'portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-white/5 text-slate-300 hover:text-white border-white/10';
      });
      const activeBtn = document.getElementById('tab-btn-' + viewName);
      if (activeBtn) {
        activeBtn.className = 'portal-nav-tab flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm';
      }

      // Hide all tab contents, show active
      document.querySelectorAll('.portal-tab-content').forEach(c => c.classList.add('hidden'));
      const activeContent = document.getElementById('portal-tab-' + viewName);
      if (activeContent) activeContent.classList.remove('hidden');

      // Update URL hash without jumping
      try {
        history.replaceState(null, '', '#' + viewName);
      } catch (e) {}

      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Render Sub-functions
    window.renderAddresses = function() {
      const listEl = document.getElementById('portal-address-list');
      if (!listEl) return;
      const addrs = window.portalData.addresses || [];
      if (addrs.length === 0) {
        listEl.innerHTML = \`
          <div class="col-span-full p-8 text-center rounded-2xl bg-surface-container border border-outline-variant/40">
            <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-2 notranslate" translate="no">home_pin</span>
            <p class="text-xs text-on-surface-variant font-medium">No saved addresses found. Add a delivery destination for fast 1-click air cargo dispatch.</p>
            <button onclick="window.openAddressModal(null)" class="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed cursor-pointer">
              + Add First Delivery Address
            </button>
          </div>
        \`;
        return;
      }
      listEl.innerHTML = addrs.map(a => \`
        <div class="p-5 rounded-2xl bg-surface-container-low border \${a.isDefault ? 'border-primary shadow-sm' : 'border-outline-variant/80'} relative space-y-3">
          \${a.isDefault ? '<span class="absolute top-4 right-4 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/20 text-primary border border-primary/30">DEFAULT</span>' : ''}
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-lg notranslate" translate="no">\${a.addressType === 'WORK' ? 'business' : 'home'}</span>
            <span class="font-bold text-xs text-on-surface uppercase font-mono">\${a.addressType || a.label || 'HOME'}</span>
          </div>
          <div>
            <div class="font-bold text-sm text-on-surface">\${a.recipientName || a.customerName || 'Customer'}</div>
            <div class="text-xs text-on-surface-variant font-mono mt-0.5">\${a.phone || a.customerPhone || ''}</div>
          </div>
          <div class="text-xs text-on-surface-variant leading-relaxed">
            \${a.addressLine1 || a.street || ''}\${a.addressLine2 ? ', ' + a.addressLine2 : ''}<br>
            \${a.city || ''}, \${a.state || ''} - <strong class="font-mono text-on-surface">\${a.pincode || ''}</strong>
          </div>
          <div class="flex items-center gap-2 pt-2 border-t border-outline-variant/40 text-xs">
            <button onclick='window.openAddressModal(\${JSON.stringify(a).replace(/'/g, "&#39;")})' class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold cursor-pointer">
              Edit
            </button>
            \${!a.isDefault ? \`<button onclick="window.deleteAddress('\${a.id}')" class="px-3 py-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 font-semibold cursor-pointer">Delete</button>\` : ''}
          </div>
        </div>
      \`).join('');
    };

    window.openAddressModal = function(existing) {
      const modal = document.getElementById('customer-address-modal');
      const title = document.getElementById('address-modal-title');
      const form = document.getElementById('address-modal-form');
      if (!modal) return;

      form.reset();
      const pinStatus = document.getElementById('pincode-status-text');
      if (pinStatus) pinStatus.textContent = '';

      if (existing) {
        title.textContent = 'Edit Delivery Address';
        document.getElementById('address-modal-id').value = existing.id || '';
        document.getElementById('address-modal-name').value = existing.recipientName || existing.customerName || '';
        document.getElementById('address-modal-phone').value = existing.phone || existing.customerPhone || '';
        document.getElementById('address-modal-pincode').value = existing.pincode || '';
        document.getElementById('address-modal-city').value = existing.city || '';
        document.getElementById('address-modal-state').value = existing.state || '';
        document.getElementById('address-modal-line1').value = existing.addressLine1 || '';
        document.getElementById('address-modal-line2').value = existing.addressLine2 || '';
        document.getElementById('address-modal-landmark').value = existing.landmark || '';
        document.getElementById('address-modal-default').checked = Boolean(existing.isDefault);
        
        const type = (existing.addressType || existing.label || 'HOME').toUpperCase();
        document.querySelectorAll('input[name="address-modal-type-radio"]').forEach(r => {
          r.checked = (r.value === type);
        });
        window.lookupPincode(existing.pincode);
      } else {
        title.textContent = 'Add New Delivery Address';
        document.getElementById('address-modal-id').value = '';
        document.getElementById('address-modal-name').value = window.portalData.customer?.name || 'Valued Customer';
        document.getElementById('address-modal-phone').value = window.portalData.customer?.phone || '+91 98290 12345';
        document.getElementById('address-modal-pincode').value = '302001';
        window.lookupPincode('302001');
      }

      modal.classList.remove('hidden');
    };

    window.closeAddressModal = function() {
      const modal = document.getElementById('customer-address-modal');
      if (modal) modal.classList.add('hidden');
    };

    window.saveAddressFromModal = async function(e) {
      e.preventDefault();
      const id = document.getElementById('address-modal-id').value;
      const name = document.getElementById('address-modal-name').value.trim();
      const phone = document.getElementById('address-modal-phone').value.trim();
      const pincode = document.getElementById('address-modal-pincode').value.trim();
      const city = document.getElementById('address-modal-city').value.trim();
      const state = document.getElementById('address-modal-state').value.trim();
      const line1 = document.getElementById('address-modal-line1').value.trim();
      const line2 = document.getElementById('address-modal-line2').value.trim();
      const landmark = document.getElementById('address-modal-landmark').value.trim();
      const isDefault = document.getElementById('address-modal-default').checked;
      const typeRadio = document.querySelector('input[name="address-modal-type-radio"]:checked');
      const addressType = typeRadio ? typeRadio.value : 'HOME';

      const payload = {
        recipientName: name,
        phone,
        pincode,
        city,
        state,
        addressLine1: line1,
        addressLine2: line2,
        landmark,
        isDefault,
        addressType,
        customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in'
      };

      const pathParts = window.location.pathname.split('/').filter(Boolean);
      const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

      try {
        let res;
        if (id) {
          res = await fetch(\`/api/stores/\${slug}/customer/address/\${id}\`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } else {
          res = await fetch(\`/api/stores/\${slug}/customer/address\`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }
        const data = await res.json();
        if (data && data.success) {
          window.showSovereignToast('Address Saved', id ? 'Delivery address updated.' : 'New delivery address added.');
          if (id) {
            const idx = window.portalData.addresses.findIndex(a => a.id === id);
            if (idx !== -1) window.portalData.addresses[idx] = data.address;
          } else {
            window.portalData.addresses.unshift(data.address);
          }
          if (isDefault) {
            window.portalData.addresses.forEach(a => {
              if (a.id !== (data.address ? data.address.id : id)) a.isDefault = false;
            });
          }
          window.renderAddresses();
          window.closeAddressModal();
        } else {
          alert('Failed to save address: ' + (data.error || 'Server error'));
        }
      } catch (err) {
        console.error(err);
        window.closeAddressModal();
      }
    };

    window.deleteAddress = async function(addressId) {
      if (!confirm('Are you sure you want to delete this address?')) return;
      const pathParts = window.location.pathname.split('/').filter(Boolean);
      const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';
      try {
        const res = await fetch(\`/api/stores/\${slug}/customer/address/\${addressId}\`, {
          method: 'DELETE'
        });
        const data = await res.json();
        if (data && data.success) {
          window.showSovereignToast('Address Removed', 'The address has been removed.');
          window.portalData.addresses = window.portalData.addresses.filter(a => a.id !== addressId);
          window.renderAddresses();
        }
      } catch(e) {
        console.error(e);
        window.portalData.addresses = window.portalData.addresses.filter(a => a.id !== addressId);
        window.renderAddresses();
      }
    };

    // Tickets
    window.renderTickets = function() {
      const listEl = document.getElementById('portal-tickets-list');
      if (!listEl) return;
      const tcks = window.portalData.tickets || [];
      if (tcks.length === 0) {
        listEl.innerHTML = \`
          <div class="p-8 text-center rounded-2xl bg-surface-container border border-outline-variant/40">
            <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-2 notranslate" translate="no">support_agent</span>
            <p class="text-xs text-on-surface-variant font-medium">No open tickets. Need help with a GI certification or logistics?</p>
            <button onclick="window.openTicketModal()" class="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed cursor-pointer">
              + Raise New Ticket
            </button>
          </div>
        \`;
        return;
      }
      listEl.innerHTML = tcks.map(t => \`
        <div onclick="window.openTicketThread('\${t.id || t.ticketNumber}')" class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/80 hover:border-primary/50 transition-all cursor-pointer space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="font-mono text-xs font-bold text-primary">\${t.ticketNumber || t.id}</span>
              <span class="text-xs font-semibold text-on-surface">\${t.subject}</span>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">\${t.status || 'OPEN'}</span>
          </div>
          <p class="text-xs text-on-surface-variant line-clamp-2">\${t.message || ''}</p>
          <div class="flex items-center justify-between text-[11px] text-on-surface-variant font-mono pt-2 border-t border-outline-variant/40">
            <span>Priority: \${t.priority || 'MEDIUM'}</span>
            <span>Category: \${t.category || 'GENERAL'}</span>
          </div>
        </div>
      \`).join('');
    };

    window.openTicketModal = function() {
      const m = document.getElementById('customer-ticket-modal');
      if (m) m.classList.remove('hidden');
    };
    window.closeTicketModal = function() {
      const m = document.getElementById('customer-ticket-modal');
      if (m) m.classList.add('hidden');
    };

    window.openTicketThread = function(ticketId) {
      const t = (window.portalData.tickets || []).find(x => x.id === ticketId || x.ticketNumber === ticketId);
      if (!t) return;
      const m = document.getElementById('customer-ticket-thread-modal');
      const subj = document.getElementById('thread-modal-subject');
      const num = document.getElementById('thread-modal-number');
      const msg = document.getElementById('thread-modal-original-msg');
      if (subj) subj.textContent = t.subject;
      if (num) num.textContent = t.ticketNumber || t.id;
      if (msg) msg.textContent = t.message;
      if (m) m.classList.remove('hidden');
    };
    window.closeTicketThread = function() {
      const m = document.getElementById('customer-ticket-thread-modal');
      if (m) m.classList.add('hidden');
    };

    // Warranties
    window.renderWarranties = function() {
      const listEl = document.getElementById('portal-warranty-list');
      if (!listEl) return;
      const wars = window.portalData.warranties || [];
      if (wars.length === 0) {
        listEl.innerHTML = \`<div class="p-6 text-center text-xs text-on-surface-variant">No registered warranties found.</div>\`;
        return;
      }
      listEl.innerHTML = wars.map(w => \`
        <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/80 space-y-3">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs text-on-surface">\${w.productTitle || 'GI Certified Brass Diya'}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">\${w.status || 'ACTIVE'}</span>
          </div>
          <div class="text-xs text-on-surface-variant font-mono">Serial: \${w.serialNumber || 'SN-GI-2026-9842'}</div>
          <div class="flex items-center justify-between text-xs pt-2 border-t border-outline-variant/40">
            <span class="text-on-surface-variant text-[11px]">Valid until: \${w.expiresAt ? new Date(w.expiresAt).toLocaleDateString() : 'Lifetime GI Guarantee'}</span>
            <button onclick="window.openWarrantyClaimModal('\${w.id}')" class="px-3 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-xs cursor-pointer">
              Claim
            </button>
          </div>
        </div>
      \`).join('');
    };

    window.openWarrantyClaimModal = function(id) {
      const m = document.getElementById('customer-warranty-claim-modal');
      if (m) m.classList.remove('hidden');
    };
    window.closeWarrantyClaimModal = function() {
      const m = document.getElementById('customer-warranty-claim-modal');
      if (m) m.classList.add('hidden');
    };

    // Wallet
    window.renderWallet = function() {
      const w = window.portalData.wallet || { balance: 1450, cashbackEarned: 850 };
      const balEl = document.getElementById('wallet-balance-display');
      const cashEl = document.getElementById('wallet-cashback-display');
      if (balEl) balEl.textContent = '₹' + Number(w.balance || 0).toLocaleString('en-IN') + '.00';
      if (cashEl) cashEl.textContent = '₹' + Number(w.cashbackEarned || 0).toLocaleString('en-IN') + '.00';
    };

    window.openWalletTopupModal = function() {
      const m = document.getElementById('customer-wallet-topup-modal');
      if (m) m.classList.remove('hidden');
    };
    window.closeWalletTopupModal = function() {
      const m = document.getElementById('customer-wallet-topup-modal');
      if (m) m.classList.add('hidden');
    };

    // Reviews
    window.renderReviews = function() {
      const listEl = document.getElementById('portal-reviews-list');
      if (!listEl) return;
      const revs = window.portalData.reviews || [];
      if (revs.length === 0) return;
      listEl.innerHTML = revs.map(r => \`
        <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/80 space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs text-on-surface">\${r.productTitle || 'Royal Peacock Brass Diya'}</span>
            <span class="text-amber-400 font-bold text-xs">★ \${r.rating || 5}.0</span>
          </div>
          <p class="text-xs text-on-surface-variant">\${r.comment || ''}</p>
        </div>
      \`).join('');
    };

    window.openReviewModal = function() {
      const m = document.getElementById('customer-review-modal');
      if (m) m.classList.remove('hidden');
    };
    window.closeReviewModal = function() {
      const m = document.getElementById('customer-review-modal');
      if (m) m.classList.add('hidden');
    };

    // Profile Save
    window.saveCustomerProfile = async function(e) {
      if (e) e.preventDefault();
      const name = document.getElementById('profile-name-input')?.value.trim();
      const phone = document.getElementById('profile-phone-input')?.value.trim();
      const email = document.getElementById('profile-email-input')?.value.trim();
      if (!name) return alert('Name is required');

      const raw = localStorage.getItem('sellerhub_buyer_session');
      let sess = {};
      if (raw) { try { sess = JSON.parse(raw); } catch(e) {} }
      sess.name = name;
      sess.phone = phone;
      sess.email = email;
      localStorage.setItem('sellerhub_buyer_session', JSON.stringify(sess));

      window.showSovereignToast('Profile Updated', 'Your profile details have been saved.');
      const navName = document.getElementById('customer-nav-name');
      if (navName) navName.textContent = name;
    };

    window.saveCustomerPassword = async function(e) {
      if (e) e.preventDefault();
      const newP = document.getElementById('profile-new-password')?.value;
      const confP = document.getElementById('profile-confirm-password')?.value;
      if (!newP || newP.length < 6) return alert('Password must be at least 6 characters.');
      if (newP !== confP) return alert('Passwords do not match.');
      window.showSovereignToast('Password Changed', 'Security password successfully updated.');
    };

    // MAIN DYNAMIC DATA LOADER
    window.loadCustomerPortalData = async function() {
      const rawSession = localStorage.getItem('sellerhub_buyer_session');
      let session = null;
      if (rawSession) {
        try { session = JSON.parse(rawSession); } catch(e) {}
      }

      const customerEmail = session?.email || 'ananya.deshmukh@craftindia.in';
      const customerName = session?.name || 'Valued Customer';
      const slug = 'artisancrafts';

      // 1. Update Header Identity with actual customer session
      const navName = document.getElementById('customer-nav-name');
      if (navName) navName.textContent = customerName;
      const navAvatar = document.getElementById('customer-nav-avatar');
      if (navAvatar) navAvatar.textContent = customerName.charAt(0).toUpperCase();
      const dropName = document.getElementById('dropdown-customer-name');
      if (dropName) dropName.textContent = customerName;
      const dropEmail = document.getElementById('dropdown-customer-email');
      if (dropEmail) dropEmail.textContent = customerEmail;

      // 2. Fetch customer portal data
      try {
        const res = await fetch(\`/api/stores/\${slug}/customer/portal?email=\${encodeURIComponent(customerEmail)}\`);
        const data = await res.json();
        if (data && data.success) {
          window.portalData = data;
          
          if (session && session.name) {
            window.portalData.customer = {
              ...window.portalData.customer,
              name: session.name,
              email: session.email,
              phone: session.phone || window.portalData.customer?.phone
            };
          }

          window.renderAddresses();
          window.renderTickets();
          window.renderWarranties();
          window.renderWallet();
          window.renderReviews();

          // Update profile inputs
          const nameInput = document.getElementById('profile-name-input');
          const emailInput = document.getElementById('profile-email-input');
          const phoneInput = document.getElementById('profile-phone-input');
          if (nameInput) nameInput.value = window.portalData.customer?.name || '';
          if (emailInput) emailInput.value = window.portalData.customer?.email || '';
          if (phoneInput) phoneInput.value = window.portalData.customer?.phone || '';
        }
      } catch (e) {
        console.warn('Customer portal data load error:', e);
        window.renderAddresses();
        window.renderTickets();
        window.renderWarranties();
        window.renderWallet();
        window.renderReviews();
      }

      // 3. Dynamic Order Loading & Celebration
      const urlParams = new URLSearchParams(window.location.search);
      const orderId = urlParams.get('orderId') || localStorage.getItem('sellerhub_latest_order_id');
      const isNew = urlParams.get('new') === 'true';

      if (orderId) {
        try {
          const ordRes = await fetch(\`/api/stores/customer/order/\${orderId}\`);
          if (ordRes.ok) {
            const ordData = await ordRes.json();
            if (ordData && ordData.order) {
              const o = ordData.order;
              const celebrateBuyer = document.getElementById('celebrate-buyer-name');
              if (celebrateBuyer) celebrateBuyer.textContent = o.customer?.name || customerName;
              const celebrateStore = document.getElementById('celebrate-store-name');
              if (celebrateStore) celebrateStore.textContent = o.storeName || 'ArtisanCrafts by Priya';
              const celebrateSummary = document.getElementById('celebrate-summary-text');
              if (celebrateSummary) {
                const itemTitle = o.items?.[0]?.title || 'Artisan Craft Masterpiece';
                celebrateSummary.innerHTML = \`Your order for <strong>\${itemTitle}</strong> from India's #1 Ranked D2C Brand <strong class="underline decoration-white/40">\${o.storeName || 'ArtisanCrafts by Priya'}</strong> has been confirmed and verified. Direct settlement of <strong class="text-white">₹\${o.totalAmount?.toLocaleString('en-IN') || 1749}</strong> was processed with zero middleman deductions.\`;
              }

              // Also update celebration banner visibility
              const banner = document.getElementById('order-celebration-banner');
              if (banner && (isNew || urlParams.has('orderId'))) {
                banner.classList.remove('hidden');
              }
            }
          }
        } catch(err) {
          console.warn('Order fetch error:', err);
        }
      } else {
        // Hide celebration banner when not arriving from order checkout
        const banner = document.getElementById('order-celebration-banner');
        if (banner && !isNew) {
          banner.classList.add('hidden');
        }
      }
    };

    // 7. INITIALIZE USER DASHBOARD SESSION & ACTIVE TAB
    (function() {
      const urlParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash.replace('#', '');
      if (hash && ['orders', 'tickets', 'warranty', 'profile', 'wallet', 'feedback', 'addresses'].includes(hash)) {
        setTimeout(() => window.switchCustomerView(hash), 150);
      } else {
        setTimeout(() => window.switchCustomerView('orders'), 150);
      }
    })();

    // Initialize on DOM load
    document.addEventListener('DOMContentLoaded', () => {
      initTheme();
      window.loadCustomerPortalData();
    });
  </script>
</body>
</html>
`;

const userDashPath = path.join(__dirname, '..', 'stitch-designs', 'user_dashboard.html');
fs.writeFileSync(userDashPath, dashboardHtml, 'utf8');
console.log('✅ Successfully generated enhanced stitch-designs/user_dashboard.html! Size:', dashboardHtml.length);
