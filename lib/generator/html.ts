import fs from 'fs';
import path from 'path';
import React from 'react';
import { createRequire } from 'module';
import { StoreBlueprint, PageModel, Theme } from '../schemas/blueprint';
import { PageRenderer } from '../../components/preview/PageRenderer';
import { GeneratedDataSnapshot } from './data-snapshot';
import { cleanBuilderAttributes } from '../security/sanitize';
import { normalizePolicyHub, buildPolicyHtmlFromDoc, sanitizePolicySlug } from '../data/policy-service';
import { normalizePublishedHtmlLinks } from '../branding/published-links';
import type { GeneratedAssetManifest } from './assets';
import {
  escapeHtmlAttr,
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  normalizeStoreLogoHref,
  sanitizeBrandCopy,
} from '../branding/store-branding';

const req = createRequire(import.meta.url);
const { renderToStaticMarkup } = req('react-dom/server') as typeof import('react-dom/server');

/**
 * Robust server-side static markup renderer that ensures ReactCurrentDispatcher
 * and React module exports have working stubs for hooks (useRef, useState, useSyncExternalStore, etc.)
 * even when called within Next.js App Router / Server Route Handler environments.
 */
function safeRenderToStaticMarkup(element: React.ReactElement): string {
  const internals = (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const dispatcher = internals?.ReactCurrentDispatcher;

  const originalDispatcher = dispatcher?.current;
  const originalUseState = (React as any).useState;
  const originalUseRef = (React as any).useRef;
  const originalUseMemo = (React as any).useMemo;
  const originalUseCallback = (React as any).useCallback;
  const originalUseEffect = (React as any).useEffect;
  const originalUseLayoutEffect = (React as any).useLayoutEffect;
  const originalUseSyncExternalStore = (React as any).useSyncExternalStore;

  const stubState = (initial: any) => [typeof initial === 'function' ? initial() : initial, () => { }];
  const stubRef = (initial: any) => ({ current: initial });
  const stubMemo = (fn: any) => fn();
  const stubCallback = (fn: any) => fn;
  const stubNoop = () => { };
  const stubSync = (_sub: any, getSnapshot: any, getServerSnapshot?: any) => {
    return getServerSnapshot ? getServerSnapshot() : getSnapshot ? getSnapshot() : undefined;
  };

  const safeDispatcher = {
    ...(dispatcher?.current || {}),
    useRef: stubRef,
    useState: stubState,
    useReducer: (_reducer: any, initialArg: any, init: any) => [init ? init(initialArg) : initialArg, () => { }],
    useMemo: stubMemo,
    useCallback: stubCallback,
    useEffect: stubNoop,
    useLayoutEffect: stubNoop,
    useContext: (ctx: any) => ctx?._currentValue,
    useSyncExternalStore: stubSync,
    useId: () => 'static-id-1',
    useTransition: () => [false, () => { }],
    useDeferredValue: (value: any) => value,
  };

  if (dispatcher) {
    dispatcher.current = safeDispatcher;
  }

  // Force direct methods on React module
  (React as any).useState = stubState;
  (React as any).useRef = stubRef;
  (React as any).useMemo = stubMemo;
  (React as any).useCallback = stubCallback;
  (React as any).useEffect = stubNoop;
  (React as any).useLayoutEffect = stubNoop;
  (React as any).useSyncExternalStore = stubSync;

  try {
    const markup = renderToStaticMarkup(element);
    return markup.replace(/<img\s+(?![^>]*\bonerror=)([^>]*?)\s*\/?>/gi, '<img $1 onerror="this.onerror=null;this.src=\'assets/images/placeholder.svg\';" />');
  } finally {
    if (dispatcher && originalDispatcher) {
      dispatcher.current = originalDispatcher;
    }
    if (originalUseState !== undefined) {
      (React as any).useState = originalUseState;
    }
    if (originalUseRef !== undefined) {
      (React as any).useRef = originalUseRef;
    }
    if (originalUseMemo !== undefined) {
      (React as any).useMemo = originalUseMemo;
    }
    if (originalUseCallback !== undefined) {
      (React as any).useCallback = originalUseCallback;
    }
    if (originalUseEffect !== undefined) {
      (React as any).useEffect = originalUseEffect;
    }
    if (originalUseLayoutEffect !== undefined) {
      (React as any).useLayoutEffect = originalUseLayoutEffect;
    }
    if (originalUseSyncExternalStore !== undefined) {
      (React as any).useSyncExternalStore = originalUseSyncExternalStore;
    }
  }
}

export interface PageGenerationSpec {
  fileName: string;
  pagePath: string;
  defaultTitle: string;
}

export const REQUIRED_PAGES: PageGenerationSpec[] = [
  { fileName: 'index.html', pagePath: '/', defaultTitle: 'Home' },
  { fileName: 'shop.html', pagePath: '/shop', defaultTitle: 'Curated Shop' },
  { fileName: 'product.html', pagePath: '/product/:id', defaultTitle: 'Product Details' },
  { fileName: 'cart.html', pagePath: '/cart', defaultTitle: 'Shopping Bag' },
  { fileName: 'checkout.html', pagePath: '/checkout', defaultTitle: 'Secure Checkout' },
  { fileName: 'contact.html', pagePath: '/contact', defaultTitle: 'Customer Concierge' },
  { fileName: 'about.html', pagePath: '/about', defaultTitle: 'Artisan Heritage Story' },
  { fileName: 'faq.html', pagePath: '/faq', defaultTitle: 'Frequently Asked Questions' },
];

export const AUTH_PAGES: PageGenerationSpec[] = [
  { fileName: 'login.html', pagePath: '/login', defaultTitle: 'Customer Sign In' },
  { fileName: 'register.html', pagePath: '/register', defaultTitle: 'Create Customer Account' },
  { fileName: 'account.html', pagePath: '/account', defaultTitle: 'My Account & Orders' },
];

/**
 * Creates a synthetic fallback PageModel if a required page is not in the blueprint.
 */
function createFallbackPageModel(spec: PageGenerationSpec, storeName: string, logoUrl?: string): PageModel {
  const commonHeader = {
    id: `hdr_${spec.fileName}`,
    type: 'header',
    name: 'Navigation Header',
    props: {
      logoText: storeName,
      logoUrl: logoUrl || '',
      logoHeight: 32,
      sticky: true,
      showUserAccount: true,
      signInIcon: '👤',
      signInLabel: 'Sign In',
      showCart: true,
      cartIcon: '🛒',
      cartLabel: 'Cart',
      showWishlist: true,
      wishlistIcon: '🤍',
      wishlistLabel: 'Wishlist',
      showSearch: true,
      searchTransparent: true,
      searchIcon: '🔍',
      searchPlaceholder: 'Search creations...',
      iconShape: 'pill',
      iconStyle: 'outline',
      menuLinks: [
        { label: 'Home', href: 'index.html' },
        { label: 'Shop', href: 'shop.html' },
        { label: 'About', href: 'about.html' },
        { label: 'FAQ', href: 'faq.html' },
        { label: 'Contact', href: 'contact.html' },
      ],
    },
    styles: {},
    children: [],
  };

  const commonFooter = {
    id: `ftr_${spec.fileName}`,
    type: 'footer',
    name: 'Storefront Footer',
    props: {
      brandName: storeName,
      logoUrl: logoUrl || '',
      showSocialLinks: true,
      copyrightText: `© ${new Date().getFullYear()} ${storeName}. Handcrafted SellerHub Heritage.`,
    },
    styles: {},
    children: [],
  };

  const cleanFallbackLogo = normalizeStoreLogoHref(logoUrl, '');
  const redirectBrandHtml = cleanFallbackLogo
    ? `<div class="px-4 py-2 mx-auto rounded-2xl bg-white/95 shadow-lg ring-1 ring-white/20 inline-flex items-center justify-center max-w-[200px] min-h-[52px]">
                  <img src="${escapeHtmlAttr(cleanFallbackLogo)}" alt="${escapeHtmlAttr(storeName)} Logo" class="h-9 w-auto max-w-[175px] object-contain" onerror="this.parentElement.style.display='none';" />
                </div>`
    : `<div class="w-14 h-14 mx-auto rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/15 inline-flex items-center justify-center bg-slate-900">
                  <img src="assets/images/favicon.svg" alt="${escapeHtmlAttr(storeName)} Logo" class="w-full h-full object-contain" />
                </div>`;

  // 1. Customer Sign In Page — now a redirect shim that opens the unified modal
  if (spec.fileName === 'login.html') {
    return {
      id: 'page_login',
      name: 'Customer Sign In',
      path: '/login',
      title: `${storeName} - Customer Sign In`,
      seo: {
        title: `Sign In - ${storeName}`,
        description: `Access your account and track your artisanal orders at ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_auth_login',
          type: 'custom-html',
          name: 'Login Redirect',
          props: {
            html: `
            <section class="py-6 sm:py-10 px-3 sm:px-6 min-h-[calc(100vh-140px)] flex items-center justify-center">
              <div class="w-full max-w-sm my-auto text-center space-y-5">
                ${redirectBrandHtml}
                <div>
                  <p class="text-[11px] font-bold uppercase tracking-widest text-emerald-400 mb-1">${escapeHtmlAttr(storeName)}</p>
                  <h2 class="font-heading text-lg font-bold text-white">Opening Sign In…</h2>
                  <p class="text-xs text-slate-400 mt-1">You will be signed in securely via our customer portal.</p>
                </div>
                <div class="w-8 h-1 mx-auto rounded-full bg-emerald-500/40 animate-pulse"></div>
              </div>
            </section>
            <script>
              (function() {
                var params = new URLSearchParams(window.location.search);
                var redirect = params.get('redirect') || '';
                var target = redirect ? (redirect.split('?')[0] + '?auth=signin&redirect=' + encodeURIComponent(redirect)) : 'index.html?auth=signin';
                window.location.replace(target);
              })();
            </script>
            `,
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  // 2. Customer Registration Page — now a redirect shim that opens the unified modal
  if (spec.fileName === 'register.html') {
    return {
      id: 'page_register',
      name: 'Create Customer Account',
      path: '/register',
      title: `${storeName} - Create Customer Account`,
      seo: {
        title: `Create Account - ${storeName}`,
        description: `Join registered users at ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_auth_register',
          type: 'custom-html',
          name: 'Registration Redirect',
          props: {
            html: `
            <section class="py-6 sm:py-10 px-3 sm:px-6 min-h-[calc(100vh-140px)] flex items-center justify-center">
              <div class="w-full max-w-sm my-auto text-center space-y-5">
                ${redirectBrandHtml}
                <div>
                  <p class="text-[11px] font-bold uppercase tracking-widest text-emerald-400 mb-1">${escapeHtmlAttr(storeName)}</p>
                  <h2 class="font-heading text-lg font-bold text-white">Opening Registration…</h2>
                  <p class="text-xs text-slate-400 mt-1">Setting up your secure customer account portal.</p>
                </div>
                <div class="w-8 h-1 mx-auto rounded-full bg-emerald-500/40 animate-pulse"></div>
              </div>
            </section>
            <script>
              (function() {
                var params = new URLSearchParams(window.location.search);
                var redirect = params.get('redirect') || '';
                var target = redirect ? (redirect.split('?')[0] + '?auth=register&redirect=' + encodeURIComponent(redirect)) : 'index.html?auth=register';
                window.location.replace(target);
              })();
            </script>
            `,
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  // 3. Customer Account Dashboard Page
  if (spec.fileName === 'account.html') {
    return {
      id: 'page_account',
      name: 'My Account & Orders',
      path: '/account',
      title: `${storeName} - User Account`,
      seo: {
        title: `My Account - ${storeName}`,
        description: `Manage your account details, wallet, and view dispatch milestones at ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_auth_account',
          type: 'custom-html',
          name: 'Account Dashboard',
          props: {
            html: `
            <section class="py-8 sm:py-12 px-3 sm:px-6 max-w-5xl mx-auto min-h-[75vh]" id="sovereign-account-portal">
              <!-- Account Header Profile -->
              <div class="bg-slate-900/90 border border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl backdrop-blur-md">
                <div class="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
                  <div class="relative group">
                    <div class="account-avatar-circle w-16 h-16 sm:w-20 sm:h-20 rounded-full aspect-square ring-2 ring-emerald-500/50 ring-offset-2 ring-offset-slate-900 bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-indigo-500/20 border border-emerald-500/40 flex items-center justify-center text-2xl font-bold text-emerald-400 shrink-0 shadow-lg overflow-hidden cursor-pointer" id="account-avatar-badge" title="Click to upload profile photo">
                      <span class="material-symbols-outlined text-3xl">person</span>
                    </div>
                    <button type="button" id="btn-change-avatar" class="absolute -bottom-0.5 -right-0.5 p-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md cursor-pointer transition-transform hover:scale-110 flex items-center justify-center" title="Upload New Profile Photo">
                      <span class="material-symbols-outlined text-xs leading-none">photo_camera</span>
                    </button>
                    <input type="file" id="account-avatar-file-input" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" />
                  </div>
                  <div>
                    <div class="flex items-center gap-2 justify-center sm:justify-start">
                      <h2 class="text-lg sm:text-xl font-heading font-bold text-white" id="account-user-name">
                        Guest Visitor
                      </h2>
                      <span id="account-verified-badge" class="verified-user-badge hidden px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/80 text-[10px] font-bold text-emerald-400 tracking-wider uppercase flex items-center gap-1">
                        <span class="material-symbols-outlined text-xs">verified</span>
                        <span>Verified User</span>
                      </span>
                    </div>
                    <p class="text-xs text-slate-400 mt-0.5" id="account-user-email">Sign in to access your orders &amp; wallet</p>
                    <div class="flex flex-wrap items-center gap-2 mt-2 justify-center sm:justify-start">
                      <span class="text-[11px] text-slate-400 font-mono" id="account-user-id">Status: Guest Session</span>
                      <a href="#wallet" id="account-wallet-chip" class="account-wallet-chip hidden px-2.5 py-0.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer">
                        <span class="material-symbols-outlined text-xs">account_balance_wallet</span>
                        <span>Wallet: <strong id="account-header-wallet-balance" class="font-mono text-emerald-400">₹0.00</strong></span>
                      </a>
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-2.5 sm:gap-3 shrink-0">
                  <a href="shop.html" class="btn-explore-shop px-3.5 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5">
                    <span>Explore Shop</span>
                    <span class="material-symbols-outlined text-sm">arrow_forward</span>
                  </a>
                  <button type="button" id="account-login-prompt-btn" data-buyer-auth-trigger="signin" class="px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer">
                    <span class="material-symbols-outlined text-sm">login</span>
                    <span>Sign In</span>
                  </button>
                  <button type="button" id="account-logout-btn" class="hidden btn-signout px-3.5 sm:px-4 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm">logout</span>
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

              <!-- Portal Navigation Tabs -->
              <div class="flex border-b border-slate-800 gap-1 sm:gap-2 mb-6 overflow-x-auto no-scrollbar" role="tablist">
                <button type="button" class="account-tab-btn active px-3 sm:px-4 py-2.5 text-xs font-bold border-b-2 border-emerald-400 text-emerald-400 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer" data-tab="orders">
                  <span class="material-symbols-outlined text-base">local_shipping</span>
                  <span>My Orders &amp; Tracking</span>
                  <span id="account-orders-badge" class="ml-1 px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono text-emerald-300">0</span>
                </button>
                <button type="button" class="account-tab-btn px-3 sm:px-4 py-2.5 text-xs font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer" data-tab="wallet">
                  <span class="material-symbols-outlined text-base">account_balance_wallet</span>
                  <span>Wallet &amp; Transactions</span>
                  <span id="account-wallet-badge" class="hidden ml-1 px-1.5 py-0.2 rounded-full bg-emerald-950 text-[10px] font-mono text-emerald-300">₹0</span>
                </button>
                <button type="button" class="account-tab-btn px-3 sm:px-4 py-2.5 text-xs font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer" data-tab="addresses">
                  <span class="material-symbols-outlined text-base">location_on</span>
                  <span>Delivery Address Book</span>
                  <span id="account-addresses-badge" class="ml-1 px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono text-slate-300">0</span>
                </button>
                <button type="button" class="account-tab-btn px-3 sm:px-4 py-2.5 text-xs font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer" data-tab="wishlist">
                  <span class="material-symbols-outlined text-base">favorite</span>
                  <span>Saved Wishlist</span>
                  <span id="account-wishlist-badge" class="ml-1 px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono text-slate-300">0</span>
                </button>
                <button type="button" class="account-tab-btn px-3 sm:px-4 py-2.5 text-xs font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer" data-tab="profile">
                  <span class="material-symbols-outlined text-base">manage_accounts</span>
                  <span>Profile &amp; Password</span>
                </button>
              </div>

              <!-- TAB PANE 1: ORDERS & TRACKING -->
              <div id="account-pane-orders" class="account-pane space-y-4">
                <div class="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 class="font-heading text-lg font-bold text-white flex items-center gap-2">
                      <span class="material-symbols-outlined text-emerald-400 text-xl">local_shipping</span>
                      <span>My Orders &amp; Live Tracking</span>
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5">Track real-time consignment dispatches, courier milestones, and carrier waybills</p>
                  </div>
                  <span class="text-xs text-slate-400 font-mono" id="account-orders-count">0 orders on file</span>
                </div>
                <div id="account-orders-list" class="space-y-4">
                  <div class="p-8 text-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-xs">
                    Loading your authenticated orders from sovereign ledger...
                  </div>
                </div>
              </div>

              <!-- TAB PANE 2: WALLET & TRANSACTIONS -->
              <div id="account-pane-wallet" class="account-pane space-y-5 hidden">
                <div class="border-b border-slate-800/80 pb-3 flex items-center justify-between">
                  <div>
                    <h3 class="font-heading text-lg font-bold text-white flex items-center gap-2">
                      <span class="material-symbols-outlined text-emerald-400 text-xl">account_balance_wallet</span>
                      <span>Store Wallet &amp; Transactions</span>
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5">Use pre-funded credits for 1-click checkout, instant refund credits, and cashback perks</p>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30" id="wallet-status-badge">
                    ACTIVE WALLET
                  </span>
                </div>

                <!-- Guest Lock Notice (Shown for guests) -->
                <div id="wallet-guest-notice" class="hidden p-8 sm:p-10 text-center border border-dashed border-slate-800 rounded-3xl bg-slate-900/40 text-slate-400 text-xs space-y-4">
                  <div class="w-14 h-14 mx-auto rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shadow-inner">
                    <span class="material-symbols-outlined text-3xl">account_balance_wallet</span>
                  </div>
                  <div class="space-y-1.5">
                    <h4 class="text-base font-bold text-white">Store Wallet &amp; Instant Cashback</h4>
                    <p class="max-w-md mx-auto text-slate-400 text-xs leading-relaxed">
                      Sign in or create a sovereign account to activate your pre-funded store wallet, receive 5% cashback on prepaid orders, and enjoy 1-click frictionless checkout.
                    </p>
                  </div>
                  <div class="pt-2">
                    <button type="button" data-buyer-auth-trigger="signin" class="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer inline-flex items-center gap-2">
                      <span class="material-symbols-outlined text-base">login</span>
                      <span>Sign In to Access Wallet</span>
                    </button>
                  </div>
                </div>

                <!-- Wallet Auth Container (Hero card & transaction ledger) -->
                <div id="wallet-auth-container" class="space-y-5">
                  <!-- Wallet Hero Card -->
                  <div class="wallet-hero-card p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/30 shadow-xl space-y-5">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span class="wallet-balance-label text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <span class="material-symbols-outlined text-emerald-400 text-sm">savings</span>
                          <span>Available Wallet Balance</span>
                        </span>
                        <div class="text-3xl sm:text-4xl font-bold font-mono text-white mt-1 flex items-baseline gap-1">
                          <span class="text-emerald-400" id="wallet-display-balance">₹0.00</span>
                        </div>
                        <p class="wallet-subtext text-[11px] text-slate-400 mt-1">Zero transaction fees • Instant auto-deduct during store checkout</p>
                      </div>

                      <!-- 5% Cashback Perk Badge -->
                      <div class="wallet-perk-badge p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-700/60 space-y-1 max-w-xs">
                        <div class="wallet-perk-title text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                          <span class="material-symbols-outlined text-sm">redeem</span>
                          <span>5% Instant Cashback Perk</span>
                        </div>
                        <p class="wallet-perk-desc text-[11px] text-slate-300 leading-relaxed">
                          Earn 5% cashback auto-credited back to this wallet balance on all prepaid catalog orders.
                        </p>
                      </div>
                    </div>

                    <!-- Quick Add Funds Controls -->
                    <div class="wallet-controls pt-4 border-t border-slate-800/80">
                      <h4 class="wallet-topup-heading text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-sm text-emerald-400">add_card</span>
                        <span>Instant Wallet Top-Up</span>
                      </h4>
                      <div class="flex flex-wrap items-center gap-2 mb-3">
                        <button type="button" class="btn-wallet-preset px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-900/60 border border-slate-700 text-xs font-mono font-semibold text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer" data-amount="500">+ ₹500</button>
                        <button type="button" class="btn-wallet-preset px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-900/60 border border-slate-700 text-xs font-mono font-semibold text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer" data-amount="1000">+ ₹1,000</button>
                        <button type="button" class="btn-wallet-preset px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-900/60 border border-slate-700 text-xs font-mono font-semibold text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer" data-amount="2500">+ ₹2,500</button>
                        <button type="button" class="btn-wallet-preset px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-900/60 border border-slate-700 text-xs font-mono font-semibold text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer" data-amount="5000">+ ₹5,000</button>
                      </div>
                      <form id="wallet-topup-form" class="flex flex-col sm:flex-row items-center gap-2 max-w-md">
                        <div class="relative w-full">
                          <span class="wallet-currency-prefix absolute left-3 top-2.5 text-xs font-mono text-slate-400">₹</span>
                          <input type="number" id="wallet-custom-amount" min="100" max="50000" step="50" placeholder="Enter custom amount (min ₹100)" class="wallet-amount-input w-full bg-slate-950 border border-slate-700 rounded-xl pl-7 pr-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
                        </div>
                        <button type="submit" id="btn-wallet-topup" class="w-full sm:w-auto px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap transition-colors shadow-md shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-1">
                          <span class="material-symbols-outlined text-sm">bolt</span>
                          <span>Add Funds</span>
                        </button>
                      </form>
                    </div>
                  </div>

                  <!-- Transaction Ledger Table -->
                  <div class="space-y-3">
                    <div class="flex items-center justify-between">
                      <h4 class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5" id="wallet-ledger-heading">
                        <span class="material-symbols-outlined text-sm text-slate-400">receipt_long</span>
                        <span>Transaction Ledger</span>
                      </h4>
                      <span class="text-[11px] text-slate-400 font-mono" id="wallet-txns-count">Showing latest activity</span>
                    </div>
                    <div class="wallet-ledger-card border border-slate-800 rounded-2xl overflow-hidden bg-slate-900/60 shadow-lg">
                      <div id="wallet-transactions-list" class="divide-y divide-slate-800/80">
                        <!-- Rendered dynamically via JavaScript -->
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- TAB PANE 3: ADDRESS BOOK -->
              <div id="account-pane-addresses" class="account-pane space-y-4 hidden">
                <div class="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 class="font-heading text-lg font-bold text-white flex items-center gap-2">
                      <span class="material-symbols-outlined text-emerald-400 text-xl">location_on</span>
                      <span>Delivery Address Book</span>
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5">Manage your shipping destinations for expedited 1-click checkout</p>
                  </div>
                  <button type="button" id="btn-add-address" class="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-sm">add</span>
                    <span>Add New Address</span>
                  </button>
                </div>

                <!-- Add/Edit Address Form Modal -->
                <div id="address-form-modal" class="hidden p-5 rounded-2xl bg-slate-900 border border-slate-700/80 space-y-4 shadow-xl">
                  <div class="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h4 class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5" id="address-form-title">
                      <span class="material-symbols-outlined text-sm text-emerald-400">home</span>
                      <span>Add New Delivery Address</span>
                    </h4>
                    <button type="button" id="btn-cancel-address" class="text-slate-400 hover:text-white text-xs flex items-center gap-1 cursor-pointer">
                      <span class="material-symbols-outlined text-sm">close</span>
                      <span>Cancel</span>
                    </button>
                  </div>
                  <form id="address-edit-form" class="space-y-3 text-xs">
                    <input type="hidden" id="addr-field-id" value="" />
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">Address Label</label>
                        <select id="addr-field-label" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none">
                          <option value="Home / Residence">Home / Residence</option>
                          <option value="Studio / Atelier">Studio / Atelier</option>
                          <option value="Work / Office">Work / Corporate</option>
                          <option value="Diplomatic Residence">Diplomatic Residence</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">Recipient Full Name *</label>
                        <input type="text" id="addr-field-name" required placeholder="e.g. Maharani Gayatri Devi" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">Contact Phone *</label>
                        <input type="tel" id="addr-field-phone" required placeholder="+91 98765 43210" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">Landmark (Optional)</label>
                        <input type="text" id="addr-field-landmark" placeholder="Near City Palace Gate" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none" />
                      </div>
                    </div>
                    <div>
                      <label class="block text-slate-300 mb-1 font-medium">Street Address / Suite *</label>
                      <input type="text" id="addr-field-line1" required placeholder="House/Flat No., Building, Street Area" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">City *</label>
                        <input type="text" id="addr-field-city" required placeholder="Jaipur" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">State *</label>
                        <input type="text" id="addr-field-state" required placeholder="Rajasthan" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label class="block text-slate-300 mb-1 font-medium">PIN Code *</label>
                        <input type="text" id="addr-field-pincode" required placeholder="302002" class="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                    </div>
                    <div class="flex items-center gap-2 pt-1">
                      <input type="checkbox" id="addr-field-default" class="rounded accent-emerald-500" />
                      <label for="addr-field-default" class="text-slate-300 cursor-pointer">Set as primary default dispatch address</label>
                    </div>
                    <div class="flex justify-end gap-2 pt-2">
                      <button type="button" id="btn-discard-address" class="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer">Cancel</button>
                      <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer">Save Address</button>
                    </div>
                  </form>
                </div>

                <div id="account-addresses-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- Injected via JavaScript -->
                </div>
              </div>

              <!-- TAB PANE 4: WISHLIST -->
              <div id="account-pane-wishlist" class="account-pane space-y-4 hidden">
                <div class="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 class="font-heading text-lg font-bold text-white flex items-center gap-2">
                      <span class="material-symbols-outlined text-rose-400 text-xl">favorite</span>
                      <span>Your Saved Wishlist</span>
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5">Handcrafted treasures and GI authentic creations reserved for future purchase</p>
                  </div>
                  <a href="shop.html" class="text-xs text-emerald-400 font-semibold hover:underline flex items-center gap-1">
                    <span>Explore Catalog</span>
                    <span class="material-symbols-outlined text-sm">arrow_forward</span>
                  </a>
                </div>
                <div id="account-wishlist-grid" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <!-- Injected via JavaScript -->
                </div>
              </div>

              <!-- TAB PANE 5: PROFILE & PASSWORD -->
              <div id="account-pane-profile" class="account-pane space-y-6 hidden">
                <div class="border-b border-slate-800/80 pb-3">
                  <h3 class="font-heading text-lg font-bold text-white flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-400 text-xl">manage_accounts</span>
                    <span>Profile Settings &amp; Security</span>
                  </h3>
                  <p class="text-xs text-slate-400 mt-0.5">Update your personal identity, contact credentials, and authentication password</p>
                </div>

                <!-- Guest Lock Notice (Shown for guests) -->
                <div id="profile-guest-notice" class="hidden p-8 sm:p-10 text-center border border-dashed border-slate-800 rounded-3xl bg-slate-900/40 text-slate-400 text-xs space-y-4">
                  <div class="w-14 h-14 mx-auto rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shadow-inner">
                    <span class="material-symbols-outlined text-3xl">manage_accounts</span>
                  </div>
                  <div class="space-y-1.5">
                    <h4 class="text-base font-bold text-white">Profile Settings &amp; Account Security</h4>
                    <p class="max-w-md mx-auto text-slate-400 text-xs leading-relaxed">
                      Please sign in to update your personal identity, manage contact mobile preferences, upload avatars, and change authentication security credentials.
                    </p>
                  </div>
                  <div class="pt-2">
                    <button type="button" data-buyer-auth-trigger="signin" class="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer inline-flex items-center gap-2">
                      <span class="material-symbols-outlined text-base">login</span>
                      <span>Sign In to Access Profile</span>
                    </button>
                  </div>
                </div>

                <div id="account-profile-grid" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <!-- Section A: Personal Information -->
                  <form id="account-profile-form" class="space-y-4 text-xs bg-slate-900/60 p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-xl">
                    <h4 class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-800 pb-2">
                      <span class="material-symbols-outlined text-emerald-400 text-base">person</span>
                      <span>Personal Information</span>
                    </h4>
                    <div>
                      <label class="block text-slate-300 mb-1 font-medium">Full Name</label>
                      <input type="text" id="prof-field-name" required class="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label class="block text-slate-300 mb-1 font-medium">Email Address (Read-only)</label>
                      <div class="relative">
                        <input type="email" id="prof-field-email" disabled class="w-full bg-slate-950/50 border border-slate-800/50 rounded-xl p-2.5 text-slate-400 outline-none cursor-not-allowed pr-20" />
                        <span class="account-email-verified-badge absolute right-2.5 top-2.5 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">Verified</span>
                      </div>
                    </div>
                    <div>
                      <label class="block text-slate-300 mb-1 font-medium">Contact Mobile / WhatsApp</label>
                      <input type="tel" id="prof-field-phone" placeholder="+91 98765 43210" class="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label class="block text-slate-300 mb-1.5 font-medium">Profile Photo &amp; Avatar</label>
                      <div class="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/80">
                        <div class="relative shrink-0">
                          <div id="profile-avatar-preview" class="account-avatar-circle w-16 h-16 sm:w-20 sm:h-20 rounded-full aspect-square ring-2 ring-emerald-500/50 ring-offset-2 ring-offset-slate-900 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-2xl flex items-center justify-center overflow-hidden shadow-md">
                            <span class="material-symbols-outlined text-3xl">person</span>
                          </div>
                        </div>
                        <div class="flex-1 space-y-2 text-center sm:text-left">
                          <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <button type="button" id="btn-upload-avatar-file" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5">
                              <span class="material-symbols-outlined text-sm">upload</span>
                              <span>Upload Photo</span>
                            </button>
                            <button type="button" id="btn-remove-avatar" class="px-3 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1">
                              <span class="material-symbols-outlined text-sm">delete</span>
                              <span>Remove</span>
                            </button>
                          </div>
                          <p class="text-[11px] text-slate-400 leading-tight">Accepts PNG, JPG, WebP, GIF (up to 5MB). Photo auto-syncs with your store account.</p>
                        </div>
                      </div>
                      <div class="mt-2">
                        <input type="text" id="prof-field-avatar" placeholder="Or paste image URL (https://...)" class="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-emerald-500" />
                      </div>
                    </div>
                    <button type="submit" id="btn-save-profile" class="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-md shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-1.5">
                      <span class="material-symbols-outlined text-sm">save</span>
                      <span>Save Profile Changes</span>
                    </button>
                  </form>

                  <!-- Section B: Password Change & Security -->
                  <form id="account-password-form" class="space-y-4 text-xs bg-slate-900/60 p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-xl">
                    <h4 class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-800 pb-2">
                      <span class="material-symbols-outlined text-emerald-400 text-base">lock</span>
                      <span>Change Password</span>
                    </h4>
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <label class="text-slate-300 font-medium">Current Password</label>
                        <button type="button" class="btn-toggle-pwd text-[11px] text-emerald-400 hover:underline cursor-pointer" data-target="prof-field-current-pwd">Show</button>
                      </div>
                      <input type="password" id="prof-field-current-pwd" required placeholder="••••••••" class="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <label class="text-slate-300 font-medium">New Password</label>
                        <button type="button" class="btn-toggle-pwd text-[11px] text-emerald-400 hover:underline cursor-pointer" data-target="prof-field-new-pwd">Show</button>
                      </div>
                      <input type="password" id="prof-field-new-pwd" required minlength="6" placeholder="At least 6 characters" class="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 outline-none focus:border-emerald-500" />
                      <!-- Password Strength Bar -->
                      <div class="space-y-1 pt-1.5" id="prof-pwd-strength-container">
                        <div class="flex justify-between text-[10px] text-slate-400">
                          <span>Password Strength</span>
                          <span id="prof-pwd-strength-text" class="font-bold text-slate-500">—</span>
                        </div>
                        <div class="grid grid-cols-4 gap-1 h-1 rounded overflow-hidden bg-slate-800">
                          <div id="prof-pwd-bar-1" class="h-1 rounded bg-slate-800 transition-colors"></div>
                          <div id="prof-pwd-bar-2" class="h-1 rounded bg-slate-800 transition-colors"></div>
                          <div id="prof-pwd-bar-3" class="h-1 rounded bg-slate-800 transition-colors"></div>
                          <div id="prof-pwd-bar-4" class="h-1 rounded bg-slate-800 transition-colors"></div>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label class="block text-slate-300 mb-1 font-medium">Confirm New Password</label>
                      <input type="password" id="prof-field-confirm-pwd" required placeholder="••••••••" class="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 outline-none focus:border-emerald-500" />
                    </div>
                    <button type="submit" id="btn-change-password" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition border border-slate-700 cursor-pointer flex items-center justify-center gap-1.5">
                      <span class="material-symbols-outlined text-sm">security</span>
                      <span>Update Password</span>
                    </button>
                  </form>
                </div>
              </div>
            </section>
            `,
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  // 4. Product Details Dynamic Page
  if (spec.fileName === 'product.html') {
    return {
      id: 'page_product',
      name: 'Product Details',
      path: '/product/:id',
      title: `${storeName} - Product Details`,
      seo: {
        title: `Product Details - ${storeName}`,
        description: 'Explore master metallurgical craftsmanship and GI authentic certification.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_product_details_dynamic',
          type: 'custom-html',
          name: 'Dynamic Product Details Showcase',
          props: {
            html: `
            <section
              class="py-10 px-4 sm:py-16 sm:px-6 max-w-6xl mx-auto min-h-[75vh]"
              id="sovereign-product-detail-container"
              data-default-tab="specs"
              data-dynamic-tabs="true"
              data-compact-specs-limit="6"
              data-show-specs="true"
              data-show-manufacturing="true"
              data-show-warranty="true"
              data-show-call-chat="true"
              data-show-call="true"
              data-show-chat="true"
              data-show-provenance="true"
            >
              <div class="text-xs text-slate-400 mb-6 flex items-center gap-2">
                <a href="index.html" class="hover:text-emerald-400 transition-colors">Home</a>
                <span>/</span>
                <a href="shop.html" class="hover:text-emerald-400 transition-colors">Shop</a>
                <span>/</span>
                <span id="product-detail-breadcrumb" class="text-slate-200">Artifact Details</span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start">
                <!-- Gallery Showcase Studio with Multi-Photo Scroll & Hover Magnifier Zoom -->
                <div class="space-y-4">
                  <!-- Main Image Zoom Frame -->
                  <div id="product-zoom-container" class="aspect-square w-full rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden relative group cursor-crosshair select-none">
                    <img
                      id="product-detail-main-image"
                      src="assets/images/placeholder.svg"
                      alt="Artisan Artifact"
                      class="w-full h-full object-cover transition-transform duration-200 ease-out origin-center"
                    />
                    <span id="product-detail-badge" class="absolute top-4 left-4 px-3 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md pointer-events-none z-10">
                      Verified Product
                    </span>
                    <!-- Fullscreen Lightbox Zoom Trigger -->
                    <button
                      type="button"
                      id="product-zoom-trigger"
                      class="absolute top-4 right-4 p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white text-xs font-semibold backdrop-blur-md flex items-center gap-1.5 shadow-lg transition-colors hover:text-emerald-400 cursor-pointer z-10"
                      title="Inspect Fullscreen (High-Resolution Lightbox)"
                    >
                      <span class="text-sm">🔍</span>
                      <span class="hidden sm:inline">Zoom Photo</span>
                    </button>
                    <!-- Main Image Prev/Next Nav Chevrons (< >) Fixed Vertical Alignment -->
                    <button
                      type="button"
                      id="product-image-prev"
                      class="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                      aria-label="Previous Image"
                      title="Previous Image"
                    >
                      <span class="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_left</span>
                    </button>
                    <button
                      type="button"
                      id="product-image-next"
                      class="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-slate-700/80 text-white flex items-center justify-center transition-colors opacity-80 hover:opacity-100 cursor-pointer z-10 shadow-lg"
                      aria-label="Next Image"
                      title="Next Image"
                    >
                      <span class="material-symbols-outlined text-lg leading-none pointer-events-none">chevron_right</span>
                    </button>
                    <!-- Hover Zoom Instruction Hint -->
                    <div id="product-zoom-hint" class="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/70 text-slate-300 text-[10px] pointer-events-none transition-opacity duration-300 opacity-0 group-hover:opacity-100 flex items-center gap-1.5 shadow-md">
                      <span>✨</span>
                      <span>Hover over photo to magnify craftsmanship</span>
                    </div>
                  </div>

                  <!-- Multiple Photos Scroll Carousel -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between">
                      <span class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <span>📸</span>
                        <span>Artisan Craft Angles &amp; Provenance</span>
                      </span>
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          id="product-thumb-prev"
                          class="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center"
                          title="Previous Photo"
                          aria-label="Previous Photo"
                        >
                          <span class="material-symbols-outlined text-sm leading-none pointer-events-none">chevron_left</span>
                        </button>
                        <button
                          type="button"
                          id="product-thumb-next"
                          class="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center"
                          title="Next Photo"
                          aria-label="Next Photo"
                        >
                          <span class="material-symbols-outlined text-sm leading-none pointer-events-none">chevron_right</span>
                        </button>
                      </div>
                    </div>
                    <!-- Horizontal Scrollable Thumbnail Strip -->
                    <div id="product-detail-thumbs" class="flex gap-2.5 overflow-x-auto scroll-smooth py-1 px-0.5 no-scrollbar"></div>
                  </div>

                  <!-- Product Video Showcase (Hydrated when product.videoUrl is set) -->
                  <div id="product-video-showcase" class="hidden rounded-2xl overflow-hidden border border-slate-800 bg-slate-950/90 p-2.5 space-y-2">
                    <div class="flex items-center justify-between text-[11px] font-semibold text-emerald-400">
                      <span class="flex items-center gap-1.5"><span>🎬</span><span>Product Video Showcase</span></span>
                      <span id="product-video-aspect-badge" class="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">16:9</span>
                    </div>
                    <div id="product-detail-video-frame" class="w-full aspect-video rounded-xl overflow-hidden bg-black">
                      <video id="product-detail-video-player" controls playsinline preload="metadata" class="w-full h-full object-contain"></video>
                    </div>
                  </div>
                </div>

                <!-- Info & Purchasing Controls -->
                <div class="space-y-6">
                  <div>
                    <span id="product-detail-category" class="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                      Handcrafted Masterpiece
                    </span>
                    <h1 id="product-detail-title" class="font-heading text-2xl sm:text-3xl font-bold text-white mt-1">
                      Loading Artisan Artifact...
                    </h1>
                  </div>

                  <div class="flex flex-wrap items-baseline gap-3 border-y border-slate-800/80 py-4">
                    <span id="product-detail-price" class="text-2xl sm:text-3xl font-bold font-mono text-emerald-400">
                      ₹0
                    </span>
                    <span id="product-detail-compare-price" class="text-base sm:text-lg font-mono text-slate-400 line-through"></span>
                    <span id="product-detail-discount-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 hidden">
                      Save 0%
                    </span>
                    <span id="product-detail-savings-amount" class="text-xs text-emerald-400 font-semibold font-mono hidden"></span>
                    <span class="text-[11px] text-slate-400 ml-auto flex items-center gap-1">
                      <span class="material-symbols-outlined text-xs text-emerald-400">verified</span>
                      <span id="product-detail-tax-note">Inclusive of all applicable taxes</span>
                    </span>
                  </div>

                  <!-- SellerHub Trust Badges Ribbon: Guild Provenance, Insured Transit, Returns & COD -->
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-1" id="product-detail-trust-ribbon">
                    <div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center gap-2 shadow-xs">
                      <span class="material-symbols-outlined text-lg text-emerald-400 notranslate" translate="no">verified_user</span>
                      <div class="min-w-0">
                        <span class="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Guild Provenance</span>
                        <span id="product-trust-assured" class="text-xs font-semibold text-emerald-400 break-words leading-snug block">GI Tagged Origin</span>
                      </div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center gap-2 shadow-xs">
                      <span class="material-symbols-outlined text-lg text-sky-400 notranslate" translate="no">local_shipping</span>
                      <div class="min-w-0">
                        <span class="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Insured Transit</span>
                        <span id="product-trust-dispatch" class="text-xs font-semibold text-white break-words leading-snug block">Air Express SLA</span>
                      </div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center gap-2 shadow-xs">
                      <span class="material-symbols-outlined text-lg text-sky-400 notranslate" translate="no">published_with_changes</span>
                      <div class="min-w-0">
                        <span class="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Returns</span>
                        <span id="product-trust-return" class="text-xs font-semibold text-white break-words leading-snug block">7-Day Free Returns</span>
                      </div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center gap-2 shadow-xs">
                      <span class="material-symbols-outlined text-lg text-amber-400 notranslate" translate="no">payments</span>
                      <div class="min-w-0">
                        <span class="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Payment</span>
                        <span id="product-trust-cod" class="text-xs font-semibold text-white break-words leading-snug block">COD Available</span>
                      </div>
                    </div>
                  </div>

                  <!-- Express Delivery Date Estimator Card -->
                  <div class="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 flex items-center justify-between text-xs" id="product-delivery-estimate-card">
                    <div class="flex items-center gap-2.5">
                      <span class="material-symbols-outlined text-emerald-400 text-lg">local_shipping</span>
                      <div>
                        <span class="text-slate-300 font-medium">Estimated Delivery: </span>
                        <span id="product-delivery-date" class="text-emerald-400 font-bold">Tuesday, 18 Nov</span>
                        <span id="product-dispatch-subtext" class="text-[11px] text-slate-400 block">Dispatches in 24–48 Business Hours via Insured Air Courier</span>
                      </div>
                    </div>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">Free Shipping</span>
                  </div>

                  <!-- Tabbed Information Studio: Specifications, Manufacturing Info, Warranty, Call & Chat, Description, Manuals -->
                  <div class="product-tabs-shell border border-slate-800/80 rounded-2xl p-4 sm:p-5 bg-slate-900/50 space-y-4 shadow-sm" data-tab-style="underline" data-tab-align="left" data-specs-layout="cards">
                    <div role="tablist" aria-label="Product details tabs" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-800 pb-px" id="product-tabs-header">
                      <button
                        type="button"
                        role="tab"
                        aria-selected="true"
                        aria-controls="product-tab-pane-specs"
                        data-product-tab="specs"
                        class="product-tab-btn active shrink-0 px-3 py-2 text-xs font-bold border-b-2 border-emerald-400 text-emerald-400 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">list_alt</span><span class="product-tab-label">Specifications</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected="false"
                        aria-controls="product-tab-pane-manufacturing"
                        data-product-tab="manufacturing"
                        class="product-tab-btn shrink-0 px-3 py-2 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">factory</span><span class="product-tab-label">Manufacturing Info</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected="false"
                        aria-controls="product-tab-pane-warranty"
                        data-product-tab="warranty"
                        class="product-tab-btn shrink-0 px-3 py-2 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">verified_user</span><span class="product-tab-label">Warranty</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected="false"
                        aria-controls="product-tab-pane-contact"
                        data-product-tab="contact"
                        class="product-tab-btn shrink-0 px-3 py-2 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">support_agent</span><span class="product-tab-label">Call &amp; Chat</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected="false"
                        aria-controls="product-tab-pane-desc"
                        data-product-tab="desc"
                        class="product-tab-btn shrink-0 px-3 py-2 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">description</span><span class="product-tab-label">Description</span></button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected="false"
                        aria-controls="product-tab-pane-documents"
                        data-product-tab="documents"
                        class="product-tab-btn hidden shrink-0 px-3 py-2 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      ><span class="product-tab-icon material-symbols-outlined text-[15px] leading-none notranslate" translate="no">menu_book</span><span class="product-tab-label">Manuals &amp; Compliance</span><span class="product-tab-count hidden px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300"></span></button>
                    </div>

                    <!-- TAB PANE 1: Compact Specifications -->
                    <div id="product-tab-pane-specs" role="tabpanel" class="product-tab-pane pt-1 space-y-3">
                      <div id="product-specifications-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">SKU Code</span>
                          <span id="product-spec-sku" class="product-spec-val font-mono text-emerald-400 font-bold">SKU-CRFT-01</span>
                        </div>
                        <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Primary Material</span>
                          <span id="product-spec-material" class="product-spec-val text-white font-medium">Pure Virgin Cast Brass</span>
                        </div>
                        <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Dimensions</span>
                          <span id="product-spec-dimensions" class="product-spec-val text-white font-medium">28 cm x 18 cm x 18 cm</span>
                        </div>
                        <div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Weight (Approx.)</span>
                          <span id="product-spec-weight" class="product-spec-val text-white font-medium">1,450 grams</span>
                        </div>
                      </div>
                      <div id="product-specs-toggle-wrap" class="hidden flex justify-center pt-1">
                        <button type="button" id="product-specs-toggle-btn" class="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"></button>
                      </div>
                      <div id="product-detail-specs-wrap" class="hidden border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                        <table class="w-full text-xs text-left">
                          <tbody id="product-detail-specs-body" class="divide-y divide-slate-800"></tbody>
                        </table>
                      </div>
                    </div>

                    <!-- TAB PANE 2: Manufacturing Info & Provenance -->
                    <div id="product-tab-pane-manufacturing" role="tabpanel" class="product-tab-pane pt-1 space-y-3 hidden">
                      <div id="product-manufacturing-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                      <div id="product-provenance-container" class="space-y-3">
                        <div class="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                          <div class="flex items-center gap-2 text-xs font-bold text-emerald-400">
                            <span class="material-symbols-outlined text-sm leading-none notranslate" translate="no">verified_user</span>
                            <span id="provenance-gi-title">Verified Origin &amp; Manufacturing Protocol</span>
                          </div>
                          <p id="product-detail-provenance-text" class="text-[11px] text-slate-300 leading-relaxed">
                            Verified manufacturer, packer, and quality assurance details.
                          </p>
                        </div>
                      </div>
                    </div>

                    <!-- TAB PANE 3: Warranty & Returns -->
                    <div id="product-tab-pane-warranty" role="tabpanel" class="product-tab-pane pt-1 space-y-3 hidden">
                      <div id="product-warranty-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                      <div id="product-warranty-claim-wrap" class="hidden pt-1"></div>
                    </div>

                    <!-- TAB PANE 4: Call & Chat -->
                    <div id="product-tab-pane-contact" role="tabpanel" class="product-tab-pane pt-1 space-y-3 hidden">
                      <div id="product-contact-panel" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                      <div id="product-contact-hours" class="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1"></div>
                    </div>

                    <!-- TAB PANE 5: Description -->
                    <div id="product-tab-pane-desc" role="tabpanel" class="product-tab-pane pt-1 space-y-3 hidden">
                      <div id="product-detail-description" class="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans space-y-2">
                        <p>Generational creation sculpted by certified master guild artisans. Accompanied by unique certificate of provenance.</p>
                      </div>
                      <div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 space-y-1">
                        <span id="product-highlight-heading" class="font-semibold text-slate-200 block">✨ Product Highlights &amp; Quality:</span>
                        <p id="product-artisan-note">Quality checked and ready for insured express dispatch.</p>
                      </div>
                    </div>

                    <!-- TAB PANE 6: Manuals & Compliance -->
                    <div id="product-tab-pane-documents" role="tabpanel" class="product-tab-pane pt-1 space-y-3 hidden">
                      <div id="product-documents-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"></div>
                    </div>
                  </div>

                  <!-- Quantity & Add to Cart -->
                  <div class="pt-2 space-y-4 border-t border-slate-800/80">
                    <div class="flex items-center gap-4">
                      <span class="text-xs font-semibold text-slate-300">Quantity:</span>
                      <div class="flex items-center border border-slate-700 bg-slate-900 rounded-lg px-2 py-1">
                        <button type="button" id="product-qty-minus" class="px-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer">-</button>
                        <span id="product-qty-val" class="px-3 text-xs font-mono font-bold text-white">1</span>
                        <button type="button" id="product-qty-plus" class="px-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer">+</button>
                      </div>
                    </div>

                    <div class="flex flex-col sm:flex-row gap-3">
                      <button type="button" id="product-add-to-cart-btn" class="flex-1 py-3 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-emerald-500/20 inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <span class="material-symbols-outlined text-sm notranslate" translate="no">shopping_bag</span>
                        <span>Add to Shopping Bag</span>
                      </button>
                      <button type="button" id="product-buy-now-btn" class="py-3 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-amber-500/20 cursor-pointer">
                        <span class="material-symbols-outlined text-sm">bolt</span>
                        <span>Instant Checkout</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      id="product-wishlist-btn"
                      class="btn-product-detail-wishlist w-full py-2.5 px-4 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-rose-400 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
                      title="Save to Wishlist"
                    >
                      <span class="material-symbols-outlined wishlist-icon text-base leading-none pointer-events-none notranslate" translate="no">favorite</span>
                      <span class="wishlist-btn-text">Save to Wishlist</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Related & Suggested Creations from Atelier Section (hidden unless store has other listed products) -->
              <div id="product-related-creations" class="hidden mt-14 pt-10 border-t border-slate-800/80 space-y-6">
                <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-400">
                      CURATED ARTISAN ACCOMPANIMENTS
                    </span>
                    <h2 class="font-heading text-xl sm:text-2xl font-bold text-white mt-0.5 flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-lg text-emerald-400 notranslate" translate="no">auto_awesome</span>
                      <span>Related Creations from the Atelier</span>
                    </h2>
                    <p class="text-xs text-slate-400 mt-0.5">
                      Companion hand-cast artifacts and textile treasures crafted with matching ancestral techniques
                    </p>
                  </div>
                  <a href="shop.html" class="text-xs text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-4 flex items-center gap-1 shrink-0">
                    <span>View Entire Catalog</span>
                    <span>→</span>
                  </a>
                </div>

                <div id="product-related-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <!-- Injected dynamically via store.js -->
                </div>
              </div>

              <!-- High-Resolution Lightbox Modal -->
              <div id="product-lightbox-modal" class="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md hidden flex-col items-center justify-center p-4 select-none">
                <div class="w-full max-w-5xl flex items-center justify-between pb-3 text-white border-b border-slate-800">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">zoom_in</span>
                    <span id="lightbox-title" class="text-xs font-bold">Artisan Artifact • High Resolution Inspection</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" id="lightbox-zoom-toggle" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-400 cursor-pointer">
                      2.5x Zoom
                    </button>
                    <button type="button" id="lightbox-close-btn" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-sm cursor-pointer" aria-label="Close Lightbox">
                      ✕
                    </button>
                  </div>
                </div>
                <div class="relative flex-1 w-full max-w-5xl flex items-center justify-center overflow-hidden my-4">
                  <button type="button" id="lightbox-prev-btn" class="absolute left-2 z-10 p-3 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-white text-base cursor-pointer shadow-xl" aria-label="Previous">
                    ◀
                  </button>
                  <img id="lightbox-main-img" src="" alt="High resolution inspection" class="max-h-[75vh] max-w-full object-contain transition-transform duration-300 rounded-xl" />
                  <button type="button" id="lightbox-next-btn" class="absolute right-2 z-10 p-3 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-white text-base cursor-pointer shadow-xl" aria-label="Next">
                    ▶
                  </button>
                </div>
                <div id="lightbox-thumbs" class="flex gap-2 overflow-x-auto max-w-xl pb-1"></div>
              </div>
            </section>
            `,
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'shop.html') {
    return {
      id: 'page_shop',
      name: 'Shop All',
      path: '/shop',
      title: `Shop All — ${storeName}`,
      seo: {
        title: `Shop All — ${storeName}`,
        description: `Browse curated collections and products from ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_shop_hero',
          type: 'hero',
          name: 'Shop Hero',
          props: {
            title: `Shop ${storeName}`,
            subtitle: 'Explore our curated collections, bestsellers, and newest arrivals.',
            ctaText: 'Browse Catalog',
            ctaLink: '#shop-catalog-grid',
          },
          styles: { minHeight: '320px' },
          children: [],
        },
        {
          id: 'sec_shop_collections',
          type: 'collection-list',
          name: 'Shop Collections',
          props: {
            title: 'Shop by Collection',
            subtitle: 'Discover curated categories tailored to your style.',
            columns: 4,
            maxItems: 4,
            textPlacement: 'overlay-bottom',
            hoverEffect: 'zoom',
          },
          styles: { padding: '40px 24px' },
          children: [],
        },
        {
          id: 'shop-catalog-grid',
          type: 'product-grid',
          name: 'All Products Catalog',
          props: {
            title: 'All Products',
            subtitle: 'Filter, sort, and explore our full collection.',
            columns: 4,
            showFilter: true,
            showSort: true,
            showQuickView: true,
            showWishlistButton: true,
            showPriceFilter: true,
          },
          styles: { padding: '48px 24px' },
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'about.html') {
    return {
      id: 'page_about',
      name: 'About Story',
      path: '/about',
      title: `${storeName} — Our Story & Heritage`,
      seo: {
        title: `Our Story — ${storeName}`,
        description: `Discover the story, craftsmanship, and values behind ${storeName}.`,
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_about_hero',
          type: 'hero',
          name: 'About Hero',
          props: {
            title: `About ${storeName}`,
            subtitle: 'Dedicated to authentic quality, thoughtful design, and an exceptional customer experience.',
            ctaText: 'Explore Catalog',
            ctaLink: 'shop.html',
          },
          styles: {},
          children: [],
        },
        {
          id: 'sec_about_story',
          type: 'image-with-text',
          name: 'Our Story & Craft',
          props: {
            heading: `The ${storeName} Promise`,
            text: `Every piece in the ${storeName} catalog is carefully curated for lasting quality, ethical sourcing, and everyday delight. We partner directly with skilled makers and trusted workshops so you receive authentic products backed by responsive support.`,
            buttonText: 'Shop Collection',
            buttonLink: 'shop.html',
            imagePosition: 'left',
          },
          styles: { padding: '48px 24px' },
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'faq.html') {
    return {
      id: 'page_faq',
      name: 'FAQ',
      path: '/faq',
      title: `${storeName} - Frequently Asked Questions`,
      seo: {
        title: `FAQ & Shipping Inquiries - ${storeName}`,
        description: 'Questions about shipping, artisan authenticity certifications, and insured transit.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_faq_block',
          type: 'faq',
          name: 'Store FAQ',
          props: {
            title: 'Frequently Asked Questions',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'cart.html') {
    return {
      id: 'page_cart',
      name: 'Cart',
      path: '/cart',
      title: `${storeName} - Your Shopping Bag`,
      seo: {
        title: `Shopping Bag - ${storeName}`,
        description: 'Review your handcrafted bag before proceeding to encrypted checkout.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_cart_summary',
          type: 'cart-summary',
          name: 'Cart Summary',
          props: {
            title: 'Your Selected Artifacts',
            emptyCartMessage: 'Your shopping bag is currently empty.',
            checkoutButtonText: 'Proceed to Secure Checkout',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'contact.html') {
    return {
      id: 'page_contact',
      name: 'Contact',
      path: '/contact',
      title: `${storeName} - Customer Concierge & Inquiries`,
      seo: {
        title: `Contact Concierge - ${storeName}`,
        description: 'Connect with our artisan concierge for bespoke commissions, bulk gifting, and showroom visits.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_contact_hero',
          type: 'hero',
          name: 'Contact Hero',
          props: {
            title: `${storeName} Concierge`,
            subtitle: 'Have questions regarding orders, sizing, custom requests, or delivery? Our support team is at your service.',
            ctaText: 'Dispatch Message',
            ctaLink: '#contact-form-section',
          },
          styles: {},
          children: [],
        },
        {
          id: 'sec_contact_form',
          type: 'contact-form',
          name: 'Concierge Inquiry Form',
          props: {
            title: `Connect with ${storeName}`,
            subtitle: 'Order assistance, bespoke inquiries, and product consultations.',
            showPhone: true,
            submitLabel: 'Send Inquiry',
            showMap: true,
            mapTitle: `${storeName} Studio & Support Hub`,
            mapLocation: '',
            mapLat: '',
            mapLng: '',
            mapZoom: 14,
            mapHeight: 260,
          },
          styles: { margin: '32px auto', padding: '32px 20px', maxWidth: '960px' },
          children: [],
        },
        commonFooter,
      ],
    };
  }

  if (spec.fileName === 'checkout.html') {
    return {
      id: 'page_checkout',
      name: 'Checkout',
      path: '/checkout',
      title: `${storeName} - Secure Checkout`,
      seo: {
        title: `Encrypted Checkout - ${storeName}`,
        description: 'Secure, encrypted settlement with UPI, Cards, NetBanking, and Cash on Delivery.',
      },
      layout: 'default',
      sections: [
        commonHeader,
        {
          id: 'sec_checkout_summary',
          type: 'checkout-summary',
          name: 'Checkout Summary',
          props: {
            title: 'Complete SellerHub Order',
          },
          styles: {},
          children: [],
        },
        commonFooter,
      ],
    };
  }

  // Generic fallback
  return {
    id: `page_${spec.fileName.replace('.html', '')}`,
    name: spec.defaultTitle,
    path: spec.pagePath,
    title: `${storeName} - ${spec.defaultTitle}`,
    seo: {
      title: `${spec.defaultTitle} - ${storeName}`,
      description: `Authentic artisan collections from ${storeName}`,
    },
    layout: 'default',
    sections: [
      commonHeader,
      {
        id: `sec_generic_${spec.fileName}`,
        type: 'hero',
        name: spec.defaultTitle,
        props: {
          title: spec.defaultTitle,
          subtitle: `Explore handcrafted offerings from ${storeName}.`,
        },
        styles: {},
        children: [],
      },
      commonFooter,
    ],
  };
}

export const POLICY_PAGES: PageGenerationSpec[] = [
  { fileName: 'privacy.html', pagePath: '/privacy', defaultTitle: 'Privacy Policy' },
  { fileName: 'transit-insurance.html', pagePath: '/transit-insurance', defaultTitle: 'Transit Insurance & Secure Dispatch' },
  { fileName: 'terms.html', pagePath: '/terms', defaultTitle: 'Terms of Service' },
];

/**
 * Formats raw plain text or HTML policies into clean HTML paragraphs
 */
function formatPolicyToHtml(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.includes('<p>') || trimmed.includes('<div>') || trimmed.includes('<section>')) {
    return trimmed;
  }
  const paragraphs = trimmed
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return `<p>${trimmed}</p>`;
  return paragraphs.map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`).join('\n');
}

/**
 * Builds a PageModel for policy and legal documentation pages with justified HTML formatting.
 */
function createPolicyPageModel(params: {
  fileName: string;
  pagePath: string;
  defaultTitle: string;
  storeName: string;
  logoUrl?: string;
  policyTitle: string;
  policyHtml: string;
}): PageModel {
  const commonHeader = {
    id: `hdr_${params.fileName}`,
    type: 'header',
    name: 'Navigation Header',
    props: {
      logoText: params.storeName,
      logoUrl: params.logoUrl || '',
      logoHeight: 32,
      sticky: true,
      showUserAccount: true,
      signInIcon: '👤',
      signInLabel: 'Sign In',
      showCart: true,
      cartIcon: '🛒',
      cartLabel: 'Cart',
      showWishlist: true,
      wishlistIcon: '🤍',
      wishlistLabel: 'Wishlist',
      showSearch: true,
      searchTransparent: true,
      searchIcon: '🔍',
      searchPlaceholder: 'Search creations...',
      iconShape: 'pill',
      iconStyle: 'outline',
      menuLinks: [
        { label: 'Home', href: 'index.html' },
        { label: 'Shop', href: 'shop.html' },
        { label: 'About', href: 'about.html' },
        { label: 'FAQ', href: 'faq.html' },
        { label: 'Contact', href: 'contact.html' },
      ],
    },
    styles: {},
    children: [],
  };

  const commonFooter = {
    id: `ftr_${params.fileName}`,
    type: 'footer',
    name: 'Storefront Footer',
    props: {
      brandName: params.storeName,
      logoUrl: params.logoUrl || '',
      showSocialLinks: true,
      copyrightText: `© ${new Date().getFullYear()} ${params.storeName}. Handcrafted SellerHub Heritage.`,
    },
    styles: {},
    children: [],
  };

  return {
    id: `page_${params.fileName.replace('.html', '')}`,
    name: params.defaultTitle,
    path: params.pagePath,
    title: `${params.storeName} - ${params.policyTitle}`,
    seo: {
      title: `${params.policyTitle} - ${params.storeName}`,
      description: `Official ${params.policyTitle} statement for ${params.storeName}.`,
    },
    layout: 'default',
    sections: [
      commonHeader,
      {
        id: `sec_policy_${params.fileName.replace('.html', '')}`,
        type: 'custom-html',
        name: params.policyTitle,
        props: {
          html: `
          <article class="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8 min-h-[70vh]">
            <header class="border-b border-slate-800 pb-6 mb-8">
              <div class="flex items-center gap-2 text-xs text-emerald-400 font-semibold tracking-wider uppercase mb-2">
                <span class="material-symbols-outlined text-sm leading-none">verified_user</span>
                <span>SellerHub Atelier Policy</span>
                <span>•</span>
                <span>Official Documentation</span>
              </div>
              <h1 class="font-heading text-3xl sm:text-4xl font-bold text-white tracking-tight">${params.policyTitle}</h1>
              <p class="text-xs text-slate-400 mt-2">Official policy document issued by ${params.storeName}. Applicable to all authenticated orders.</p>
            </header>
            <div class="policy-html-content text-slate-300 text-sm sm:text-base leading-relaxed space-y-4 text-left sm:text-justify">
              ${params.policyHtml}
            </div>
            <div class="mt-12 pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
              <div>Need clarification regarding this policy? Connect directly with ${params.storeName} Support.</div>
              <a href="contact.html" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold transition-colors">
                Contact ${params.storeName} Support →
              </a>
            </div>
          </article>
          `,
        },
        styles: {},
        children: [],
      },
      commonFooter,
    ],
  };
}

function sanitizeStyleCssValue(raw: unknown): string {
  return String(raw ?? '')
    .replace(/<\/style/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
}

function buildStyleRuleBody(stylesObj: Record<string, any> | undefined): string {
  if (!stylesObj || typeof stylesObj !== 'object') return '';
  const unitlessProps = new Set(['opacity', 'zIndex', 'order', 'fontWeight', 'lineHeight', 'flexGrow', 'flexShrink']);
  const decls: string[] = [];
  for (const [key, value] of Object.entries(stylesObj)) {
    if (value === undefined || value === null || value === '' || typeof value === 'object') continue;
    if (key === 'customCss') {
      const cleanedCustom = sanitizeStyleCssValue(value).replace(/[{}]/g, '').trim();
      if (cleanedCustom && cleanedCustom.includes(':')) {
        decls.push(cleanedCustom.endsWith(';') ? cleanedCustom : `${cleanedCustom};`);
      }
      continue;
    }
    const cssProp = key.startsWith('--') ? key : key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    let cssVal = typeof value === 'number' && !unitlessProps.has(key) && !key.startsWith('--') ? `${value}px` : sanitizeStyleCssValue(value);
    if (key === 'opacity' && typeof value === 'number' && value > 1) {
      cssVal = String(value / 100);
    }
    if (!cssVal) continue;
    decls.push(`${cssProp}: ${cssVal} !important;`);
  }
  return decls.join(' ');
}

function collectNodeResponsiveRules(
  nodes: any[] | undefined,
  buckets: { mobile: string[]; tablet: string[]; desktop: string[] }
): void {
  if (!Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    const safeId = String(node.id || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const rs = node.responsiveStyles;
    if (safeId && rs && typeof rs === 'object') {
      (['mobile', 'tablet', 'desktop'] as const).forEach((bp) => {
        const body = buildStyleRuleBody(rs[bp]);
        if (body) {
          buckets[bp].push(`.sovereign-node-${safeId} { ${body} }`);
        }
      });
    }
    if (Array.isArray(node.children)) collectNodeResponsiveRules(node.children, buckets);
    if (Array.isArray(node.subsections)) collectNodeResponsiveRules(node.subsections, buckets);
  }
}

function buildResponsivePageCss(page?: PageModel): string {
  if (!page) return '';
  const buckets = { mobile: [] as string[], tablet: [] as string[], desktop: [] as string[] };
  const safePageId = String(page.id || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const po = (page as any).responsiveOverrides;
  if (safePageId && po && typeof po === 'object') {
    (['mobile', 'tablet', 'desktop'] as const).forEach((bp) => {
      const pad = po[bp]?.containerPadding;
      if (pad) {
        buckets[bp].push(`[data-page-id="${page.id}"] > div, [data-sovereign-page-id="${page.id}"] > div { padding: ${sanitizeStyleCssValue(pad)} !important; }`);
      }
    });
  }
  collectNodeResponsiveRules(page.sections, buckets);

  const chunks: string[] = [];
  if (buckets.mobile.length > 0) {
    chunks.push(`@media (max-width: 639px) { ${buckets.mobile.join(' ')} }`);
  }
  if (buckets.tablet.length > 0) {
    chunks.push(`@media (min-width: 640px) and (max-width: 1023px) { ${buckets.tablet.join(' ')} }`);
  }
  if (buckets.desktop.length > 0) {
    chunks.push(`@media (min-width: 1024px) { ${buckets.desktop.join(' ')} }`);
  }
  return chunks.join('\n    ');
}

/**
 * Wraps rendered HTML inside a complete standalone HTML5 document.
 */
export function wrapHtmlDocument(params: {
  title: string;
  description: string;
  bodyHtml: string;
  storeName: string;
  logoUrl?: string;
  faviconUrl?: string;
  assetManifest?: GeneratedAssetManifest;
  theme?: Theme;
  page?: PageModel;
  storeSlug?: string;
  extraHead?: string;
}): string {
  const {
    title,
    description,
    bodyHtml,
    storeName,
    logoUrl,
    faviconUrl,
    assetManifest,
    theme,
    page,
    storeSlug,
    extraHead,
  } = params;
  const assetVersion = Date.now();
  const safeStoreSlug = String(storeSlug || '').trim();
  const cleanStoreName =
    String(storeName || '').trim() ||
    (safeStoreSlug ? safeStoreSlug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Online Store');
  const safeTitle = formatBrowserTabTitle({
    pageTitle: title,
    seoTitle: page?.seo?.title,
    storeName: cleanStoreName,
    storeSlug: safeStoreSlug,
    pageName: page?.name,
    pagePath: page?.path,
  });
  const safeDescription = sanitizeBrandCopy(description, cleanStoreName, safeStoreSlug) || `${cleanStoreName} — Official Online Store`;

  const resolvedFaviconHref = (() => {
    if (assetManifest?.faviconHref) {
      const h = assetManifest.faviconHref;
      return h.startsWith('http://') || h.startsWith('https://') || h.startsWith('data:')
        ? h
        : `${h}?v=${assetVersion}`;
    }
    if (!isGenericFaviconPlaceholder(faviconUrl)) return String(faviconUrl);
    if (logoUrl && !logoUrl.includes('/assets/logo.svg')) return String(logoUrl);
    return `assets/images/favicon.svg?v=${assetVersion}`;
  })();
  const resolvedFaviconMime = assetManifest?.faviconMime || 'image/svg+xml';
  const fallbackSvgHref = `${assetManifest?.fallbackSvgHref || 'assets/images/favicon.svg'}?v=${assetVersion}`;
  const appleTouchHref = (() => {
    const rawApple = assetManifest?.appleTouchIconHref || resolvedFaviconHref;
    return rawApple.startsWith('http://') || rawApple.startsWith('https://') || rawApple.startsWith('data:')
      ? rawApple
      : `${rawApple.split('?')[0]}?v=${assetVersion}`;
  })();
  const normalizedParamLogo = normalizeStoreLogoHref(logoUrl, safeStoreSlug);
  const normalizedManifestLogo = normalizeStoreLogoHref(assetManifest?.logoAssetHref, safeStoreSlug);
  const resolvedLogoForMeta = normalizedManifestLogo || normalizedParamLogo || '';
  const resolvedAuthModalLogo = normalizedManifestLogo || normalizedParamLogo || '';
  const resolvedOgImage = page?.seo?.ogImage || (resolvedLogoForMeta && !resolvedLogoForMeta.startsWith('data:') ? resolvedLogoForMeta : '');
  const primaryColor = theme?.colors?.primary || '#10B981';
  const bootstrapStorePayload = JSON.stringify({
    name: cleanStoreName,
    slug: safeStoreSlug,
    logoUrl: resolvedAuthModalLogo,
    faviconUrl: !isGenericFaviconPlaceholder(faviconUrl) ? faviconUrl : (resolvedLogoForMeta || ''),
    primaryColor,
    tabTitle: safeTitle,
  }).replace(/</g, '\\u003c');

  const themeMode = (theme as any)?.mode === 'dark' ? 'dark' : 'light';
  const rawThemeBg = theme?.colors?.background;
  const rawThemeText = theme?.colors?.text;
  const effectiveBg =
    page?.backgroundColor ||
    (themeMode === 'light' && (!rawThemeBg || rawThemeBg.toUpperCase() === '#090D16') ? '#F8FAFC' : rawThemeBg) ||
    '#F8FAFC';
  const effectiveText =
    (page as any)?.styles?.color ||
    (themeMode === 'light' && (!rawThemeText || rawThemeText.toUpperCase() === '#F8FAFC') ? '#0F172A' : rawThemeText) ||
    '#0F172A';
  const bgImageStyle = page?.backgroundImage
    ? `background-image: url('${page.backgroundImage}'); background-size: cover; background-position: center;`
    : '';

  const iconLinksHtml =
    resolvedFaviconHref === fallbackSvgHref
      ? `<link rel="icon" href="${escapeHtmlAttr(fallbackSvgHref)}" type="image/svg+xml" sizes="any">\n  <link rel="shortcut icon" href="${escapeHtmlAttr(fallbackSvgHref)}">\n  <link rel="apple-touch-icon" href="${escapeHtmlAttr(appleTouchHref)}">`
      : `<link rel="icon" href="${escapeHtmlAttr(fallbackSvgHref)}" type="image/svg+xml">\n  <link rel="icon" href="${escapeHtmlAttr(resolvedFaviconHref)}" type="${escapeHtmlAttr(resolvedFaviconMime)}" sizes="any">\n  <link rel="shortcut icon" href="${escapeHtmlAttr(resolvedFaviconHref)}">\n  <link rel="apple-touch-icon" href="${escapeHtmlAttr(appleTouchHref)}">`;

  const themeEffectPreset = (theme as any)?.effects?.themeEffectPreset || '';
  return `<!DOCTYPE html>
<html lang="en" data-theme="${themeMode}" data-bs-theme="${themeMode}" data-theme-effect="${escapeHtmlAttr(themeEffectPreset)}" style="color-scheme: ${themeMode};">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="store-slug" content="${escapeHtmlAttr(safeStoreSlug)}">
  <title>${escapeHtmlAttr(safeTitle)}</title>
  <meta name="description" content="${escapeHtmlAttr(safeDescription)}">
  <meta name="application-name" content="${escapeHtmlAttr(cleanStoreName)}">
  <meta name="theme-color" content="${escapeHtmlAttr(primaryColor)}">
  <meta property="og:site_name" content="${escapeHtmlAttr(cleanStoreName)}">
  <meta property="og:title" content="${escapeHtmlAttr(safeTitle)}">
  <meta property="og:description" content="${escapeHtmlAttr(safeDescription)}">${resolvedOgImage ? `\n  <meta property="og:image" content="${escapeHtmlAttr(resolvedOgImage)}">` : ''}
  ${iconLinksHtml}
  <link rel="manifest" href="${escapeHtmlAttr(assetManifest?.manifestHref || 'site.webmanifest')}?v=${assetVersion}">
  <script>window.__SOVEREIGN_STORE__ = ${bootstrapStorePayload};</script>
  ${extraHead ? `${extraHead}\n  ` : ''}<!-- Google Fonts Preconnect and Typefaces -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400..900&family=Cormorant+Garamond:ital,wght@0,400..700;1,400..700&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Plus+Jakarta+Sans:ital,wght@0,300..800;1,300..800&family=Outfit:wght@300..900&family=Inter:wght@300..900&family=Space+Grotesk:wght@300..700&family=Syne:wght@400..800&family=Montserrat:ital,wght@0,300..900;1,300..900&family=Caveat:wght@400..700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
  <!-- Bootstrap 5.3.3 / 6 Framework (CSS & Icons) -->
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH" crossorigin="anonymous">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">

  <!-- Tailwind CSS Standalone CDN with Theme Configuration -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    window.tailwind = window.tailwind || {};
    tailwind.config = {
      darkMode: ['class', '[data-theme="dark"]'],
      theme: {
        extend: {
          colors: {
            brand: {
              primary: 'var(--color-primary, ${theme?.colors?.primary || '#10B981'})',
              secondary: 'var(--color-secondary, ${theme?.colors?.secondary || '#F59E0B'})',
              accent: 'var(--color-accent, ${theme?.colors?.accent || '#8B5CF6'})',
            }
          },
          fontFamily: {
            heading: ['var(--font-heading, "Cinzel", serif)'],
            body: ['var(--font-body, "Plus Jakarta Sans", sans-serif)'],
          }
        }
      }
    }
  </script>
  <link rel="stylesheet" href="assets/css/store.css">
  <style>
    :root {
      --color-background: ${effectiveBg};
      --color-text: ${effectiveText};
      --color-primary: ${theme?.colors?.primary || '#10B981'};
      --color-secondary: ${theme?.colors?.secondary || '#F59E0B'};
      --color-accent: ${theme?.colors?.accent || '#8B5CF6'};
      --color-surface: ${theme?.colors?.surface || (themeMode === 'light' ? '#FFFFFF' : '#0F172A')};
      --color-border: ${theme?.colors?.border || (themeMode === 'light' ? '#E2E8F0' : '#1E293B')};
      --color-muted: ${theme?.colors?.muted || (themeMode === 'light' ? '#64748B' : '#94A3B8')};
      --font-heading: ${theme?.typography?.fontHeading || "'Cinzel', serif"};
      --font-body: ${theme?.typography?.fontBody || "'Plus Jakarta Sans', sans-serif"};${theme?.colors?.headingColor ? `\n      --heading-color: ${theme.colors.headingColor};` : ''}${(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((t) => (theme?.colors as any)?.[`${t}Color`] ? `\n      --${t}-color: ${(theme?.colors as any)[`${t}Color`]};` : '').join('')}
      --max-width: ${page?.containerWidth || theme?.layout?.maxWidth || '1280px'};
    }
    html[data-theme="light"] {
      color-scheme: light;
    }
    html[data-theme="dark"] {
      color-scheme: dark;
    }
    body {
      background-color: ${effectiveBg};
      color: ${effectiveText};
      font-family: var(--font-body, 'Plus Jakarta Sans', sans-serif);
      ${bgImageStyle}
    }
    .policy-html-content p {
      text-align: justify;
      text-justify: inter-word;
      margin-bottom: 1.25rem;
      line-height: 1.8;
    }
    .policy-html-content h2, .policy-html-content h3 {
      font-family: var(--font-heading, "Cinzel", serif);
      color: var(--color-text, #ffffff);
      margin-top: 1.5rem;
      margin-bottom: 0.75rem;
      font-weight: 700;
    }
    .policy-html-content ul {
      list-style-type: disc;
      padding-left: 1.5rem;
      margin-bottom: 1.25rem;
    }
    .policy-html-content li {
      margin-bottom: 0.5rem;
    }
  </style>
  ${(() => {
      const responsiveCss = buildResponsivePageCss(page);
      return responsiveCss ? `<style id="sovereign-responsive-styles">\n    ${responsiveCss}\n  </style>` : '';
    })()}
</head>
<body class="theme-transition min-h-screen" data-theme="${themeMode}" ${bgImageStyle ? `style="${bgImageStyle}"` : ''}>
  <!-- Accessible Skip-to-Content Link -->
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <main id="main-content" role="main">
    ${normalizePublishedHtmlLinks(bodyHtml, safeStoreSlug)}
  </main>

  <!-- Standalone Cart Drawer -->
  <div id="sovereign-cart-overlay" class="cart-drawer-overlay"></div>
  <aside id="sovereign-cart-drawer" class="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping Bag">
    <!-- Header -->
    <div class="cart-drawer-header">
      <div class="cart-drawer-header-left">
        <span class="material-symbols-outlined cart-drawer-header-icon">shopping_bag</span>
        <div>
          <h3 class="cart-drawer-title">Your Shopping Bag</h3>
          <p id="cart-drawer-subtitle" class="cart-drawer-subtitle">Handcrafted Artisan Treasures</p>
        </div>
      </div>
      <button type="button" id="cart-drawer-close" aria-label="Close shopping bag" class="cart-drawer-close-btn" title="Close bag">✕</button>
    </div>

    <!-- Active Delivery Address Bar (Address details) -->
    <div id="cart-drawer-address-section" class="cart-drawer-address-section">
      <div class="cart-drawer-address-bar">
        <div class="cart-drawer-addr-info">
          <span class="material-symbols-outlined cart-drawer-addr-icon">location_on</span>
          <div class="min-w-0">
            <span class="cart-drawer-addr-label">Deliver to:</span>
            <span id="cart-drawer-active-address" class="cart-drawer-addr-val"></span>
          </div>
        </div>
        <button type="button" id="cart-drawer-change-addr-btn" class="cart-drawer-addr-btn">Change</button>
      </div>
      <!-- Guest address prompt (shown to unauthenticated users) -->
      <div id="cart-drawer-guest-addr-prompt" class="cart-drawer-guest-addr-prompt hidden">
        <span class="material-symbols-outlined" style="font-size:16px;flex-shrink:0;">login</span>
        <span>Sign in to set your delivery address</span>
        <button type="button" class="cart-drawer-guest-addr-login-btn" data-buyer-auth-trigger="signin">Sign In</button>
      </div>
      <!-- Inline Address Quick Switcher -->
      <div id="cart-drawer-address-dropdown" class="cart-drawer-address-dropdown hidden">
        <div class="cart-drawer-dropdown-title">Saved Delivery Destinations:</div>
        <div id="cart-drawer-address-list" class="cart-drawer-address-options"></div>
        <div class="cart-drawer-pincode-row">
          <input type="text" id="cart-drawer-quick-pincode" placeholder="Enter Pincode (e.g. 302002)" maxlength="6" class="cart-drawer-pincode-input" />
          <button type="button" id="cart-drawer-quick-pincode-btn" class="cart-drawer-pincode-btn">Update</button>
        </div>
      </div>
    </div>

    <!-- Scrollable Bag Body -->
    <div class="cart-drawer-scroll-body">
      <!-- Free Shipping Progress Bar -->
      <div id="cart-free-shipping-bar" class="cart-free-shipping-bar" style="--progress: 0%;">
        <div class="flex items-center justify-between gap-2 text-[11px] font-semibold mb-1.5">
          <span id="cart-free-shipping-text">Add ₹1,999 more for Free Insured Shipping</span>
          <span id="cart-free-shipping-pct" class="font-mono text-emerald-400">0%</span>
        </div>
        <progress id="cart-free-shipping-progress" value="0" max="100" class="sovereign-progress w-full h-1.5 rounded-full overflow-hidden"></progress>
      </div>

      <!-- Items List -->
      <div id="cart-drawer-items" class="cart-drawer-items-list"></div>

      <!-- Coupon Apply and Remove Section -->
      <div class="cart-drawer-coupon-box">
        <div class="cart-drawer-coupon-header">
          <span class="material-symbols-outlined text-sm text-emerald-500">local_offer</span>
          <span class="cart-drawer-coupon-title">Privilege Voucher</span>
        </div>
        <div id="cart-drawer-coupon-input-group" class="cart-drawer-coupon-input-group">
          <input type="text" id="cart-drawer-coupon-input" placeholder="e.g. FESTIVE2026, ARTISAN10" class="cart-drawer-coupon-input" />
          <button type="button" id="cart-drawer-coupon-btn" class="cart-drawer-coupon-btn">Apply</button>
        </div>
        <div id="cart-drawer-applied-coupon" class="cart-drawer-applied-coupon hidden">
          <div class="flex items-center gap-1.5 min-w-0">
            <span>🎟️</span>
            <strong id="cart-drawer-applied-code" class="cart-drawer-applied-code"></strong>
            <span id="cart-drawer-applied-text" class="cart-drawer-applied-text"></span>
          </div>
          <button type="button" id="cart-drawer-coupon-remove-btn" class="cart-drawer-coupon-remove-btn" title="Remove coupon">✕ Remove</button>
        </div>
        <div id="cart-drawer-coupon-msg" class="cart-drawer-coupon-msg hidden"></div>
        <div id="cart-drawer-promo-chips" class="flex flex-wrap gap-1.5 mt-2"></div>
      </div>

      <!-- Recent / Suggested Products in cards with photo and add options -->
      <div class="cart-drawer-suggestions-box">
        <div class="cart-drawer-suggestions-header">
          <div class="flex items-center gap-2">
            <span class="cart-drawer-sugg-icon-badge" aria-hidden="true">
              <span class="material-symbols-outlined">diamond</span>
            </span>
            <span class="cart-drawer-sugg-title">You May Also Cherish</span>
          </div>
          <span class="cart-drawer-sugg-sub">Handcrafted accompaniments</span>
        </div>
        <div id="cart-drawer-suggestions" class="cart-drawer-suggestions-list"></div>
      </div>
    </div>

    <!-- Drawer Footer Summary -->
    <div class="cart-drawer-footer">
      <div class="cart-drawer-summary-rows">
        <div class="cart-drawer-summary-row">
          <span class="cart-drawer-summary-label">Subtotal</span>
          <span id="cart-drawer-subtotal" class="cart-drawer-summary-val font-mono">₹0</span>
        </div>
        <div id="cart-drawer-discount-row" class="cart-drawer-summary-row text-emerald-500 hidden">
          <span class="cart-drawer-summary-label">Privilege Discount</span>
          <span id="cart-drawer-discount" class="cart-drawer-summary-val font-mono font-bold">-₹0</span>
        </div>
        <div class="cart-drawer-summary-row text-xs">
          <span class="cart-drawer-summary-label">Insured Shipping</span>
          <span class="text-emerald-500 font-semibold font-mono">Complimentary</span>
        </div>
        <div class="cart-drawer-summary-total-row">
          <span class="cart-drawer-total-label">Estimated Total</span>
          <span id="cart-drawer-total" class="cart-drawer-total-val font-mono">₹0</span>
        </div>
      </div>
      <a href="checkout.html" class="cart-drawer-checkout-btn">
        <span>Proceed to Checkout</span>
        <span>→</span>
      </a>
      <div class="cart-drawer-trust-row">
        <span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[13px] leading-none text-emerald-400">verified_user</span><span>GI Authenticity</span></span>
        <span class="opacity-40">•</span>
        <span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[13px] leading-none text-emerald-400">local_shipping</span><span>Insured Transit</span></span>
        <span class="opacity-40">•</span>
        <span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[13px] leading-none text-emerald-400">lock</span><span>256-Bit SSL</span></span>
      </div>
    </div>
  </aside>

  <!-- Standalone Buyer Authentication Modal -->
  <div id="sovereign-auth-overlay" class="fixed inset-0 bg-black/80 backdrop-blur-md z-[10000] hidden opacity-0 transition-opacity duration-300" aria-hidden="true"></div>
  <div id="sovereign-auth-modal" class="fixed inset-0 z-[10001] hidden items-center justify-center p-2 sm:p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="sovereign-auth-title">
    <div class="sovereign-modal-card relative w-full max-w-md my-auto bg-slate-950/95 backdrop-blur-2xl border border-slate-800 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col max-h-[90vh] text-slate-100 font-sans">
      <!-- Subtle Top Accent Line -->
      <div class="h-1 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-indigo-500 shrink-0"></div>

      <!-- Production-Grade Centered Brand Header -->
      <div class="relative px-6 pt-6 pb-4 border-b border-slate-800/80 bg-gradient-to-b from-slate-900/90 to-slate-950/80 text-center shrink-0">
        <button type="button" id="sovereign-auth-close" class="absolute top-4 right-4 text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer" aria-label="Close authentication modal">
          <span class="material-symbols-outlined text-lg leading-none">close</span>
        </button>

        <div class="flex flex-col items-center gap-2.5">
          <div id="sovereign-auth-logo-wrap" class="${resolvedAuthModalLogo ? 'inline-flex' : 'hidden'} px-4 py-2 rounded-2xl bg-white/95 shadow-lg shadow-black/30 ring-1 ring-white/20 items-center justify-center max-w-[220px] min-h-[56px]">
            <img id="sovereign-auth-logo-img" src="${escapeHtmlAttr(resolvedAuthModalLogo)}" alt="${escapeHtmlAttr(cleanStoreName)} Logo" class="h-10 sm:h-12 w-auto max-w-[190px] object-contain" onerror="var w=document.getElementById('sovereign-auth-logo-wrap');var f=document.getElementById('sovereign-auth-logo-fallback');if(w)w.style.display='none';if(f){f.classList.remove('hidden');f.classList.add('inline-flex');f.style.display='inline-flex';}" />
          </div>
          <div id="sovereign-auth-logo-fallback" class="${resolvedAuthModalLogo ? 'hidden' : 'inline-flex'} w-14 h-14 rounded-2xl overflow-hidden bg-slate-900 shadow-lg shadow-emerald-500/25 ring-1 ring-white/15 items-center justify-center">
            <img id="sovereign-auth-crest-img" src="${escapeHtmlAttr(fallbackSvgHref)}" alt="${escapeHtmlAttr(cleanStoreName)} Logo" class="w-full h-full object-contain" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" />
            <span class="hidden w-full h-full bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 font-heading font-extrabold text-2xl items-center justify-center">${escapeHtmlAttr((cleanStoreName || 'S').trim().charAt(0).toUpperCase())}</span>
          </div>
          <div class="space-y-0.5 max-w-full px-4">
            <div class="flex items-center justify-center gap-2">
              <h2 id="sovereign-auth-title" class="text-base sm:text-lg font-bold text-white tracking-tight break-words">${escapeHtmlAttr(cleanStoreName)}</h2>
            </div>
            <p id="sovereign-auth-subtitle" class="text-xs text-slate-400">Sign in or create your customer account</p>
          </div>
        </div>
      </div>

      <!-- Segmented Pill Navigation Tabs -->
      <div id="sovereign-auth-tabs" class="px-5 pt-4 pb-1 shrink-0">
        <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold">
          <button type="button" id="auth-tab-btn-signin" class="py-2 rounded-lg text-center bg-emerald-500 text-slate-950 font-bold shadow-sm transition-all cursor-pointer">Sign In</button>
          <button type="button" id="auth-tab-btn-register" class="py-2 rounded-lg text-center text-slate-400 hover:text-white transition-all cursor-pointer">Create Account</button>
        </div>
      </div>

      <!-- Modal Body -->
      <div class="sovereign-modal-body px-5 sm:px-6 py-4 overflow-y-auto space-y-3.5 flex-1 min-h-0">
        <!-- Error Banner -->
        <div id="auth-modal-error" class="hidden p-3 text-xs rounded-xl bg-rose-950/70 border border-rose-700/60 text-rose-200 flex items-center justify-between">
          <span id="auth-modal-error-text">⚠️ Error message</span>
          <button type="button" id="auth-modal-error-dismiss" class="text-rose-300 hover:text-white text-sm ml-2 cursor-pointer">✕</button>
        </div>

        <!-- Success Banner -->
        <div id="auth-modal-success" class="hidden p-3 text-xs rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-emerald-200">
          <span id="auth-modal-success-text">✓ Welcome!</span>
        </div>

        <!-- 1-Click Demo Login Quick Button -->
        <button
          type="button"
          id="auth-modal-demo-login"
          class="w-full py-2.5 px-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <span class="material-symbols-outlined text-sm text-indigo-300">bolt</span>
          <span>Quick 1-Click Demo Login</span>
        </button>

        <div class="relative flex py-0.5 items-center">
          <div class="flex-grow border-t border-slate-800"></div>
          <span class="flex-shrink mx-3 text-[10px] text-slate-500 uppercase tracking-wider font-medium">Or continue with email</span>
          <div class="flex-grow border-t border-slate-800"></div>
        </div>

        <!-- TAB 1: SIGN IN FORM -->
        <form id="auth-modal-signin-form" class="space-y-3.5">
          <div>
            <label for="auth-modal-signin-email" class="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">mail</span>
              <input type="email" id="auth-modal-signin-email" required placeholder="you@example.com" class="w-full h-11 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="auth-modal-signin-password" class="text-xs font-medium text-slate-300">Password</label>
              <button type="button" id="auth-modal-toggle-signin-pwd" class="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer">Show</button>
            </div>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">lock</span>
              <input type="password" id="auth-modal-signin-password" required placeholder="••••••••" class="w-full h-11 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
          </div>
          <button type="submit" id="auth-modal-signin-submit" class="w-full h-11 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 text-xs sm:text-sm font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer">Sign In →</button>
          <div class="text-center pt-0.5">
            <button type="button" id="auth-modal-switch-to-register" class="text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">New customer? <span class="underline font-semibold">Create an account</span></button>
          </div>
        </form>

        <!-- TAB 2: REGISTER FORM -->
        <form id="auth-modal-register-form" class="space-y-3 hidden">
          <div>
            <label for="auth-modal-reg-name" class="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">person</span>
              <input type="text" id="auth-modal-reg-name" required placeholder="e.g. Radhika Sharma" class="w-full h-10 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
          </div>
          <div>
            <label for="auth-modal-reg-email" class="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">mail</span>
              <input type="email" id="auth-modal-reg-email" required placeholder="you@example.com" class="w-full h-10 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
          </div>
          <div>
            <label for="auth-modal-reg-phone" class="block text-xs font-medium text-slate-300 mb-1">Phone (Optional for Order Updates)</label>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">call</span>
              <input type="tel" id="auth-modal-reg-phone" placeholder="+91 98765 43210" class="w-full h-10 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="auth-modal-reg-password" class="text-xs font-medium text-slate-300">Create Password</label>
              <button type="button" id="auth-modal-toggle-reg-pwd" class="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer">Show</button>
            </div>
            <div class="relative">
              <span class="material-symbols-outlined text-base text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">lock</span>
              <input type="password" id="auth-modal-reg-password" required minlength="6" placeholder="At least 6 characters" class="w-full h-10 pl-10 pr-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors" />
            </div>
            <!-- Password Strength Bars -->
            <div id="auth-modal-pwd-strength" class="space-y-1 pt-1.5 hidden">
              <div class="flex justify-between text-[10px] text-slate-400">
                <span>Password Security</span>
                <span id="pwd-strength-label" class="font-bold text-rose-400">Weak</span>
              </div>
              <div class="grid grid-cols-4 gap-1 h-1 rounded overflow-hidden bg-slate-800">
                <div class="pwd-strength-bar h-1 rounded bg-slate-800"></div>
                <div class="pwd-strength-bar h-1 rounded bg-slate-800"></div>
                <div class="pwd-strength-bar h-1 rounded bg-slate-800"></div>
                <div class="pwd-strength-bar h-1 rounded bg-slate-800"></div>
              </div>
            </div>
          </div>
          <div class="text-[11px] text-slate-400 leading-relaxed bg-slate-900/70 px-3 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
            <span class="material-symbols-outlined text-sm text-emerald-400">verified_user</span>
            <span>256-bit Encrypted • Secure Checkout &amp; Order Tracking</span>
          </div>
          <button type="submit" id="auth-modal-reg-submit" class="w-full h-11 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 text-xs sm:text-sm font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer">Create Account →</button>
          <div class="text-center pt-0.5">
            <button type="button" id="auth-modal-switch-to-signin" class="text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">Already have an account? <span class="underline font-semibold">Sign In</span></button>
          </div>
        </form>

        <!-- TAB 3: USER PROFILE (AUTHENTICATED) -->
        <div id="auth-modal-profile-view" class="space-y-3 hidden">
          <div class="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div id="auth-modal-profile-avatar" class="account-avatar-circle w-11 h-11 rounded-full aspect-square ring-2 ring-emerald-500/40 bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 font-bold text-base flex items-center justify-center shrink-0 overflow-hidden">U</div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <h3 id="auth-modal-profile-name" class="text-sm font-bold text-white truncate">User</h3>
                <span class="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-semibold border border-emerald-500/30 flex items-center gap-0.5"><span class="material-symbols-outlined text-[10px]">verified</span> Verified User</span>
              </div>
              <p id="auth-modal-profile-email" class="text-xs text-slate-400 truncate">user@example.com</p>
              <p id="auth-modal-profile-phone" class="text-xs text-slate-400"></p>
            </div>
          </div>
          <div class="p-2.5 bg-emerald-950/30 border border-emerald-800/40 rounded-xl space-y-1">
            <div class="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm">badge</span>
              <span>User Account: Active</span>
            </div>
            <p class="text-[11px] text-slate-300">
              User ID: <code id="auth-modal-profile-id" class="bg-slate-900 px-1 py-0.5 rounded text-emerald-300">user_...</code>
            </p>
          </div>
          <div>
            <h4 class="text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Recent Orders</span>
              <span id="auth-modal-orders-count" class="text-[11px] text-slate-400">(0)</span>
            </h4>
            <div id="auth-modal-orders-list" class="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              <div class="text-center py-3 px-3 bg-slate-950/40 rounded-xl border border-slate-800/60 text-slate-400 text-xs">No orders placed yet.</div>
            </div>
          </div>
          <div class="pt-1 flex gap-2.5">
            <button type="button" id="auth-modal-signout-btn" class="btn-signout flex-1 py-2 px-3 bg-rose-950/40 hover:bg-rose-900/40 border border-rose-800/60 text-rose-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer">Sign Out</button>
            <button type="button" id="auth-modal-close-profile-btn" class="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer">Close</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- Live Store Support Floating Button & Bidirectional Chat Studio            -->
  <!-- ========================================================================= -->
  <button
    type="button"
    id="sovereign-ai-chat-btn"
    class="chat-floating-btn fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[80] flex items-center gap-1.5 px-3 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-lg shadow-emerald-950/40 hover:shadow-emerald-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer group border border-emerald-400/30"
    aria-label="${storeName} Live Support"
    title="${storeName} Live Support"
  >
    <span class="material-symbols-outlined text-lg leading-none">support_agent</span>
    <span class="font-sans font-semibold tracking-wide text-xs hidden sm:inline max-w-[120px] truncate">${storeName} Support</span>
    <span class="relative flex h-2 w-2">
      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
      <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-200"></span>
    </span>
  </button>

  <!-- Live Support Window Drawer -->
  <div
    id="sovereign-ai-chat-drawer"
    class="chat-drawer-container fixed bottom-20 right-3 sm:right-5 z-[90] w-[calc(100vw-24px)] sm:w-[400px] h-[540px] max-h-[82vh] rounded-3xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/70 shadow-2xl flex flex-col overflow-hidden text-slate-100 hidden transition-all duration-300 font-sans"
    role="dialog"
    aria-labelledby="sovereign-ai-chat-title"
  >
    <!-- Top Aura -->
    <div class="h-1.5 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-indigo-500"></div>

    <!-- Header -->
    <div class="chat-header flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/70">
      <div class="flex items-center gap-3 min-w-0">
        <div class="chat-header-avatar w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center text-lg shrink-0 shadow-md">
          <span class="material-symbols-outlined text-xl">support_agent</span>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h3 id="sovereign-ai-chat-title" class="text-xs font-bold text-white break-words">${storeName} Live Support</h3>
            <span class="chat-status-badge text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">ONLINE</span>
          </div>
          <p id="sovereign-ai-chat-subtitle" class="text-[10px] text-slate-400 break-words">Orders, Deliveries, Products &amp; Inquiries</p>
        </div>
      </div>

      <div class="flex items-center gap-1 shrink-0">
        <!-- Voice readout toggle (TTS) -->
        <button
          type="button"
          id="sovereign-chat-tts-toggle"
          class="chat-action-btn p-2 rounded-xl text-slate-400 transition-colors text-sm cursor-pointer flex items-center justify-center"
          title="Toggle Voice Readout"
          aria-label="Toggle Voice Readout"
        >
          <span class="material-symbols-outlined text-base">volume_up</span>
        </button>
        <!-- Close button -->
        <button
          type="button"
          id="sovereign-chat-close"
          class="chat-action-btn chat-close-btn p-2 rounded-xl text-slate-400 transition-colors text-sm cursor-pointer flex items-center justify-center"
          aria-label="Close Assistant"
        >
          <span class="material-symbols-outlined text-base">close</span>
        </button>
      </div>
    </div>

    <!-- Quick Prompts Chips Ribbon -->
    <div id="sovereign-chat-quick-prompts" class="px-3 py-2 border-b border-slate-800/60 bg-slate-950/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
      <button type="button" class="quick-chip whitespace-nowrap text-[10px] px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1" data-prompt="How do I track my active order shipment?">
        <span class="material-symbols-outlined text-xs">local_shipping</span>
        <span>Track Order</span>
      </button>
      <button type="button" class="quick-chip whitespace-nowrap text-[10px] px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1" data-prompt="What active coupon or discount codes can I apply today?">
        <span class="material-symbols-outlined text-xs">local_offer</span>
        <span>Promo Codes</span>
      </button>
      <button type="button" class="quick-chip whitespace-nowrap text-[10px] px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1" data-prompt="How does the wallet cashback and balance refund work?">
        <span class="material-symbols-outlined text-xs">account_balance_wallet</span>
        <span>Wallet Balance</span>
      </button>
      <button type="button" class="quick-chip whitespace-nowrap text-[10px] px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1" data-prompt="How do I verify the authenticity certificate for products?">
        <span class="material-symbols-outlined text-xs">verified</span>
        <span>Authenticity</span>
      </button>
    </div>

    <!-- Message Transcript Container -->
    <div id="sovereign-chat-messages" class="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
      <!-- Default Initial Welcome Message -->
      <div class="chat-msg chat-msg-bot flex items-start gap-2.5 max-w-[90%]">
        <div class="chat-avatar w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-sm">support_agent</span>
        </div>
        <div class="chat-msg-bubble rounded-2xl rounded-tl-sm bg-slate-800/90 border border-slate-700/60 p-3 text-slate-200 space-y-1 shadow-sm leading-relaxed">
          <p>Hello! Welcome to <strong>${storeName}</strong> Live Support. Ask anything about tracking your orders, wallet balance, promo codes, or products.</p>
          <p class="chat-msg-hint text-[10px] text-slate-400">💡 Speak through the microphone or attach photos for instant help.</p>
        </div>
      </div>
    </div>

    <!-- Voice Dictation Wave Animation Indicator (hidden when inactive) -->
    <div id="sovereign-chat-voice-indicator" class="hidden px-4 py-2 bg-emerald-950/50 border-t border-emerald-500/30 items-center justify-between text-xs text-emerald-300 shrink-0">
      <div class="flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
        <span class="font-medium text-[11px]">Listening... speak clearly now</span>
      </div>
      <button type="button" id="sovereign-chat-voice-stop" class="text-[10px] uppercase font-bold text-rose-400 hover:text-rose-300 cursor-pointer">Stop</button>
    </div>

    <!-- Media Attachment Preview Bar (hidden when empty) -->
    <div id="sovereign-chat-media-preview" class="hidden px-3 py-2 bg-slate-950/60 border-t border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
      <!-- Dynamically filled thumbnails -->
    </div>

    <!-- Input Footer -->
    <div class="chat-input-footer p-3 bg-slate-950/80 border-t border-slate-800/80 shrink-0">
      <form id="sovereign-chat-form" class="flex items-center gap-1.5">
        <!-- Hidden File Input for Photos and Videos -->
        <input type="file" id="sovereign-chat-file-input" accept="image/*,video/*" multiple class="hidden" />

        <!-- Media Upload Button -->
        <button
          type="button"
          id="sovereign-chat-media-btn"
          class="chat-action-btn p-2 rounded-xl text-slate-400 transition-colors text-sm cursor-pointer flex items-center justify-center"
          title="Upload photo or video for analysis"
          aria-label="Upload photo or video"
        >
          <span class="material-symbols-outlined text-base">photo_camera</span>
        </button>

        <!-- Voice Speech-to-Text Microphone Button -->
        <button
          type="button"
          id="sovereign-chat-mic-btn"
          class="chat-action-btn p-2 rounded-xl text-slate-400 transition-colors text-sm cursor-pointer flex items-center justify-center"
          title="Voice Dictation"
          aria-label="Speak using microphone"
        >
          <span class="material-symbols-outlined text-base">mic</span>
        </button>

        <!-- Text Input -->
        <input
          type="text"
          id="sovereign-chat-input"
          placeholder="Ask about orders, delivery, products..."
          autocomplete="off"
          class="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 outline-none focus:border-emerald-500"
        />

        <!-- Send Button -->
        <button
          type="submit"
          id="sovereign-chat-send-btn"
          class="chat-send-btn p-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs active:scale-95 transition-all shadow-md shadow-emerald-500/20 cursor-pointer flex items-center justify-center"
          aria-label="Send message"
        >
          <span class="material-symbols-outlined text-base leading-none">send</span>
        </button>
      </form>
    </div>
  </div>

  <!-- Product Quick View Native Dialog -->
  <dialog id="sovereign-quickview-modal" closedby="any" class="sovereign-dialog fixed inset-0 m-auto z-[10002] w-[calc(100vw-24px)] max-w-3xl p-0 rounded-3xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl overflow-hidden" aria-labelledby="quickview-title">
    <div class="sovereign-modal-card relative w-full grid grid-cols-1 md:grid-cols-2">
      <button type="button" id="sovereign-quickview-close" class="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors" aria-label="Close Quick View">✕</button>
      <div class="aspect-square bg-slate-900 overflow-hidden flex items-center justify-center">
        <img id="quickview-img" src="" alt="Product preview" loading="lazy" decoding="async" class="w-full h-full object-cover" />
      </div>
      <div class="p-6 sm:p-7 flex flex-col justify-between gap-5">
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <span id="quickview-category" class="text-[11px] font-bold uppercase tracking-wider text-emerald-400"></span>
            <span id="quickview-stock" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">In Stock</span>
          </div>
          <h3 id="quickview-title" class="text-xl font-bold leading-snug"></h3>
          <div class="flex items-baseline gap-2.5">
            <output id="quickview-price" class="text-2xl font-extrabold text-emerald-400 font-mono"></output>
            <span id="quickview-compare" class="text-sm text-slate-400 line-through font-mono hidden"></span>
          </div>
          <p id="quickview-desc" class="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-4"></p>
        </div>
        <div class="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button type="button" id="quickview-add-cart" data-action="quick-add" class="btn-add-to-cart flex-1 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer">Add to Cart</button>
          <a id="quickview-details-link" href="product.html" class="px-4 py-3 rounded-xl border border-slate-700 hover:border-slate-500 text-center text-xs sm:text-sm font-semibold transition-colors">Full Details →</a>
        </div>
      </div>
    </div>
  </dialog>

  <!-- Native Popover Toast & ARIA Live Announcer -->
  <div id="sovereign-toast-popover" popover="manual" role="status" aria-live="polite" class="sovereign-toast-popover"></div>
  <div id="sovereign-recent-purchase" class="sovereign-recent-purchase" aria-live="polite"><div class="srp-media"><img id="srp-thumb" class="srp-thumb" alt="Purchased product" referrerpolicy="no-referrer" style="display:none" /><span class="srp-avatar" id="srp-avatar">S</span><span class="srp-verified-dot" aria-hidden="true"></span></div><div class="srp-text"><div class="srp-kicker">&#10003; Verified Purchase</div><div id="srp-main"></div><div id="srp-sub"></div></div><button type="button" id="srp-close" aria-label="Dismiss">&times;</button></div>
  <div id="sovereign-aria-live" class="sr-only" aria-live="polite" aria-atomic="true"></div>

  <!-- Reusable Native HTML Templates -->
  <template id="sovereign-product-card-tpl">
    <article role="article" class="sovereign-product-card product-card group rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden flex flex-col justify-between transition-all" data-animate="fade-up">
      <div class="relative aspect-square overflow-hidden bg-slate-950">
        <a data-tpl-link href="product.html" class="block w-full h-full">
          <img data-tpl-img src="" alt="" loading="lazy" decoding="async" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        </a>
        <span data-tpl-badge class="hidden absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold"></span>
        <button type="button" data-tpl-quickview class="btn-quick-view absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-950/80 text-white text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">Quick View</button>
      </div>
      <div class="p-4 space-y-2">
        <span data-tpl-cat class="text-[10px] uppercase tracking-wider font-semibold text-emerald-400 block"></span>
        <h3 data-tpl-title class="font-semibold text-sm line-clamp-2"></h3>
        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <span data-tpl-price class="font-mono font-bold text-sm text-emerald-400"></span>
          <button type="button" data-tpl-add data-add-to-cart data-action="quick-add" class="btn-add-to-cart px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer">Add</button>
        </div>
      </div>
    </article>
  </template>

  <template id="sovereign-cart-item-tpl">
    <div class="cart-drawer-item">
      <div class="cart-drawer-item-thumb"><img data-tpl-img src="" alt="" loading="lazy" /></div>
      <div class="cart-drawer-item-details">
        <p data-tpl-title class="cart-drawer-item-title"></p>
        <p data-tpl-price class="cart-drawer-item-price"></p>
        <div class="cart-drawer-qty-controls">
          <button type="button" data-qty-change="-1" class="cart-qty-btn" aria-label="Decrease quantity">−</button>
          <span data-tpl-qty class="cart-qty-val">1</span>
          <button type="button" data-qty-change="1" class="cart-qty-btn" aria-label="Increase quantity">+</button>
          <button type="button" data-remove-item class="cart-remove-btn" aria-label="Remove item">Remove</button>
        </div>
      </div>
    </div>
  </template>

  <template id="sovereign-search-result-tpl">
    <a data-tpl-link href="product.html" role="option" class="search-result-item">
      <img data-tpl-img src="" alt="" loading="lazy" />
      <div class="search-result-info">
        <div data-tpl-title class="search-result-title"></div>
        <div data-tpl-price class="search-result-price"></div>
      </div>
    </a>
  </template>

  <!-- Bootstrap 5.3.3 / 6 Bundle with Popper -->
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js" integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz" crossorigin="anonymous"></script>
  <script src="assets/js/store.js"></script>
  <script src="/static/cookie-consent.js" defer></script>
  <script src="/static/realtime-sync.js" defer></script>
  <script src="/static/product-data-fetcher.js" defer></script>
  <script src="/static/storefront_polish.js" defer></script>
</body>
</html>`;
}

function ensurePublishedMenuLinksHasFaq(menuLinks: unknown): Array<{ label: string; href: string; target?: string }> {
  const defaults = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Story', href: '/about' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Contact', href: '/contact' },
  ];
  if (!Array.isArray(menuLinks) || menuLinks.length === 0) return defaults;
  const hasFaq = menuLinks.some((link: any) => {
    const href = String(link?.href || '').toLowerCase();
    const label = String(link?.label || '').trim().toLowerCase();
    return href === '/faq' || href === 'faq.html' || href.endsWith('/faq') || label === 'faq';
  });
  if (hasFaq) return menuLinks as Array<{ label: string; href: string; target?: string }>;
  const next = [...(menuLinks as Array<{ label: string; href: string; target?: string }>)];
  const contactIdx = next.findIndex((l) => String(l?.href || '').toLowerCase().includes('contact') || String(l?.label || '').trim().toLowerCase() === 'contact');
  if (contactIdx >= 0) {
    next.splice(contactIdx, 0, { label: 'FAQ', href: '/faq' });
  } else {
    next.push({ label: 'FAQ', href: '/faq' });
  }
  return next;
}

function syncPageMasterChrome(
  targetPage: PageModel,
  masterHeader: any,
  masterFooter: any,
  masterAnnouncement: any,
  blueprint: StoreBlueprint,
  hdrAnatomy?: any
): void {
  const headerSection = targetPage.sections.find((s) => s.type === 'header');
  if (headerSection && masterHeader && !headerSection.props?._independentHeader) {
    const resolvedLogoUrl =
      masterHeader.props?.logoUrl !== undefined
        ? masterHeader.props.logoUrl
        : headerSection.props?.logoUrl !== undefined
          ? headerSection.props.logoUrl
          : blueprint.store.logoUrl;
    const masterLogoText = String(masterHeader.props?.logoText || '').trim();
    const fallbackLogoText = String(headerSection.props?.logoText || '').trim();
    const isPlaceholderBrand = (v: string) =>
      /^(artisancrafts|artisancrafts by priya|artisan crafts|sovereign store|my store)$/i.test(v);
    const resolvedLogoText =
      masterLogoText && (!isPlaceholderBrand(masterLogoText) || !blueprint.store.name || /^(artisancrafts|store_artisan)/i.test(blueprint.store.slug || ''))
        ? masterLogoText
        : fallbackLogoText && !isPlaceholderBrand(fallbackLogoText)
          ? fallbackLogoText
          : blueprint.store.name;
    headerSection.props = {
      ...(headerSection.props || {}),
      ...(masterHeader.props || {}),
      menuLinks:
        masterHeader.props?.menuLinksEdited === true && Array.isArray(masterHeader.props?.menuLinks)
          ? masterHeader.props.menuLinks
          : ensurePublishedMenuLinksHasFaq(masterHeader.props?.menuLinks || headerSection.props?.menuLinks),
      logoText: resolvedLogoText,
      logoUrl: resolvedLogoUrl,
      logoHeight: masterHeader.props?.logoHeight ?? headerSection.props?.logoHeight ?? 32,
      showCart: masterHeader.props?.showCart ?? headerSection.props?.showCart ?? hdrAnatomy?.showCart ?? true,
      showSearch: masterHeader.props?.showSearch ?? headerSection.props?.showSearch ?? hdrAnatomy?.showSearch ?? true,
      showWishlist: masterHeader.props?.showWishlist ?? headerSection.props?.showWishlist ?? true,
      showUserAccount: masterHeader.props?.showUserAccount ?? headerSection.props?.showUserAccount ?? true,
      sticky: masterHeader.props?.sticky ?? headerSection.props?.sticky ?? hdrAnatomy?.sticky ?? true,
    };
    headerSection.styles = {
      ...(headerSection.styles || {}),
      ...(masterHeader.styles || {}),
    };
    if (masterHeader.className !== undefined) headerSection.className = masterHeader.className;
    if (masterHeader.customAttributes) headerSection.customAttributes = masterHeader.customAttributes;
    if (masterHeader.animation) headerSection.animation = masterHeader.animation;
    if (masterHeader.visibility) headerSection.visibility = masterHeader.visibility;
    if ((masterHeader as any).conditionalVisibility) (headerSection as any).conditionalVisibility = (masterHeader as any).conditionalVisibility;
    if ((masterHeader as any).name) (headerSection as any).name = (masterHeader as any).name;
    if (Array.isArray(masterHeader.children)) headerSection.children = masterHeader.children;
    if (Array.isArray((masterHeader as any).subsections)) (headerSection as any).subsections = (masterHeader as any).subsections;
    if (masterHeader.responsiveStyles) {
      headerSection.responsiveStyles = {
        ...headerSection.responsiveStyles,
        ...masterHeader.responsiveStyles,
      };
    }
  }

  const footerSection = targetPage.sections.find((s) => s.type === 'footer');
  if (footerSection && masterFooter && !footerSection.props?._independentFooter) {
    const isPlaceholderBrandFooter = (v?: string) =>
      !v || /^(artisancrafts|artisancrafts by priya|artisan crafts|sovereign store|my store)$/i.test(String(v).trim());
    const isArtisanSlug = /^(artisancrafts|store_artisan)/i.test(blueprint.store.slug || '');
    const mergedFooterBrand =
      !isArtisanSlug && isPlaceholderBrandFooter(masterFooter.props?.brandName)
        ? blueprint.store.name
        : masterFooter.props?.brandName || footerSection.props?.brandName || blueprint.store.name;
    const mergedFooterCol1 =
      !isArtisanSlug && isPlaceholderBrandFooter(masterFooter.props?.col1Heading)
        ? mergedFooterBrand
        : masterFooter.props?.col1Heading;
    footerSection.props = {
      ...(footerSection.props || {}),
      ...(masterFooter.props || {}),
      brandName: mergedFooterBrand,
      ...(mergedFooterCol1 !== undefined ? { col1Heading: mergedFooterCol1 } : {}),
      menuLinks: masterFooter.props?.menuLinks ?? footerSection.props?.menuLinks,
      links: masterFooter.props?.links ?? footerSection.props?.links,
      socialLinks: masterFooter.props?.socialLinks ?? footerSection.props?.socialLinks,
    };
    footerSection.styles = {
      ...(footerSection.styles || {}),
      ...(masterFooter.styles || {}),
    };
    if (masterFooter.className !== undefined) footerSection.className = masterFooter.className;
    if (masterFooter.customAttributes) footerSection.customAttributes = masterFooter.customAttributes;
    if (masterFooter.animation) footerSection.animation = masterFooter.animation;
    if (masterFooter.visibility) footerSection.visibility = masterFooter.visibility;
    if ((masterFooter as any).conditionalVisibility) (footerSection as any).conditionalVisibility = (masterFooter as any).conditionalVisibility;
    if ((masterFooter as any).name) (footerSection as any).name = (masterFooter as any).name;
    if (Array.isArray(masterFooter.children)) footerSection.children = masterFooter.children;
    if (Array.isArray((masterFooter as any).subsections)) (footerSection as any).subsections = (masterFooter as any).subsections;
    if (masterFooter.responsiveStyles) {
      footerSection.responsiveStyles = {
        ...footerSection.responsiveStyles,
        ...masterFooter.responsiveStyles,
      };
    }
  }

  const annSection = targetPage.sections.find((s) => s.type === 'announcement-bar');
  if (annSection && masterAnnouncement && annSection.id !== masterAnnouncement.id && !annSection.props?._independentAnnouncement) {
    annSection.props = {
      ...(annSection.props || {}),
      ...(masterAnnouncement.props || {}),
    };
    annSection.styles = {
      ...(annSection.styles || {}),
      ...(masterAnnouncement.styles || {}),
    };
    if (masterAnnouncement.className !== undefined) annSection.className = masterAnnouncement.className;
    if (masterAnnouncement.customAttributes) annSection.customAttributes = masterAnnouncement.customAttributes;
    if (masterAnnouncement.animation) annSection.animation = masterAnnouncement.animation;
    if (masterAnnouncement.visibility) annSection.visibility = masterAnnouncement.visibility;
    if ((masterAnnouncement as any).conditionalVisibility) (annSection as any).conditionalVisibility = (masterAnnouncement as any).conditionalVisibility;
    if ((masterAnnouncement as any).name) (annSection as any).name = (masterAnnouncement as any).name;
    if (Array.isArray(masterAnnouncement.children)) {
      annSection.children = masterAnnouncement.children;
    }
    if (Array.isArray((masterAnnouncement as any).subsections)) {
      (annSection as any).subsections = (masterAnnouncement as any).subsections;
    }
    if (masterAnnouncement.responsiveStyles) {
      annSection.responsiveStyles = {
        ...annSection.responsiveStyles,
        ...masterAnnouncement.responsiveStyles,
      };
    }
  }
}

/**
 * Generates all required static HTML pages for the published storefront.
 */
export async function generateAllHtmlPages(
  outputDir: string,
  blueprint: StoreBlueprint,
  dataSnapshot: GeneratedDataSnapshot,
  assetManifest?: GeneratedAssetManifest
): Promise<string[]> {
  const generatedFiles: string[] = [];
  const effectiveStoreLogo =
    blueprint.store.logoUrl ||
    dataSnapshot.settings?.logoUrl ||
    dataSnapshot.store?.logoUrl ||
    '';
  const effectiveStoreFavicon =
    blueprint.store.faviconUrl ||
    dataSnapshot.settings?.faviconUrl ||
    dataSnapshot.store?.faviconUrl ||
    '';

  const dataContext = {
    products: dataSnapshot.products,
    collections: Array.isArray(dataSnapshot.collections) ? dataSnapshot.collections : [],
    inventory: dataSnapshot.products.map((p) => ({
      productId: p.id,
      stockStatus: p.stockStatus || 'in_stock',
      stockQuantity: p.stockQuantity ?? 10,
    })),
    settings: dataSnapshot.settings,
    logistics: dataSnapshot.logistics,
    store: dataSnapshot.store,
  };

  // 0. Extract master header and master footer for 100% synchronized navigation links & branding
  const homePage = blueprint.pages.find((p) => p.id === 'page_home' || p.path === '/') || blueprint.pages[0];
  const masterHeader =
    homePage?.sections.find((s) => s.type === 'header') ||
    blueprint.pages.flatMap((p) => p.sections).find((s) => s.type === 'header');
  const masterFooter =
    homePage?.sections.find((s) => s.type === 'footer') ||
    blueprint.pages.flatMap((p) => p.sections).find((s) => s.type === 'footer');
  const masterAnnouncement =
    homePage?.sections.find((s) => s.type === 'announcement-bar') ||
    blueprint.pages.flatMap((p) => p.sections).find((s) => s.type === 'announcement-bar');

  for (const spec of REQUIRED_PAGES) {
    // 1. Locate matching page in blueprint or build fallback
    let pageModel = blueprint.pages.find((p) => {
      if (spec.pagePath === '/' && (p.path === '/' || p.id === 'page_home')) return true;
      if (spec.pagePath === '/shop' && (p.path === '/shop' || p.id === 'page_shop')) return true;
      if (spec.pagePath === '/product/:id' && (p.path.includes('/product') || p.id === 'page_product')) return true;
      if (spec.pagePath === '/cart' && (p.path === '/cart' || p.id === 'page_cart')) return true;
      if (spec.pagePath === '/checkout' && (p.path === '/checkout' || p.id === 'page_checkout')) return true;
      if (spec.pagePath === '/contact' && (p.path === '/contact' || p.id === 'page_contact')) return true;
      if (spec.pagePath === '/login' && (p.path === '/login' || p.id === 'page_login')) return true;
      if (spec.pagePath === '/register' && (p.path === '/register' || p.id === 'page_register')) return true;
      if (spec.pagePath === '/account' && (p.path === '/account' || p.id === 'page_account')) return true;
      return p.path === spec.pagePath;
    });

    if (!pageModel) {
      pageModel = createFallbackPageModel(spec, blueprint.store.name, blueprint.store.logoUrl);
    }

    const sanitizedPage: PageModel = JSON.parse(JSON.stringify(pageModel));

    // Synchronize master header, footer, and announcement bar while keeping explicit independent page overrides
    const hdrAnatomy = sanitizedPage.defaultComponentAnatomy?.header || blueprint.theme?.anatomyDefaults?.header;
    syncPageMasterChrome(sanitizedPage, masterHeader, masterFooter, masterAnnouncement, blueprint, hdrAnatomy);

    // Ensure dynamic modern product details showcase is on product.html
    if (spec.fileName === 'product.html') {
      const hasProductShowcase = sanitizedPage.sections.some(
        (s) =>
          s.type === 'product-detail' ||
          (s.type === 'custom-html' &&
            (s.props?.html || '').includes('sovereign-product-detail-container') &&
            (s.props?.html || '').includes('product-detail-specs-body'))
      );
      if (!hasProductShowcase) {
        const fallbackProductPage = createFallbackPageModel(spec, blueprint.store.name, blueprint.store.logoUrl);
        sanitizedPage.sections = fallbackProductPage.sections;
        syncPageMasterChrome(sanitizedPage, masterHeader, masterFooter, masterAnnouncement, blueprint, hdrAnatomy);
      }
    }

    // Ensure contact form includes OpenStreetMap window integration
    if (spec.fileName === 'contact.html') {
      const contactForm = sanitizedPage.sections.find((s) => s.type === 'contact-form');
      if (contactForm) {
        const storeLoc = blueprint.store || {};
        contactForm.props = {
          showMap: true,
          mapTitle: `${blueprint.store.name} Studio & Support Hub`,
          mapLocation: storeLoc.address || storeLoc.city || '',
          mapLat: storeLoc.latitude ?? '',
          mapLng: storeLoc.longitude ?? '',
          mapZoom: 15,
          mapHeight: 260,
          ...contactForm.props,
        };
      }
    }

    // Ensure cart summary is on cart.html, and remove redundant checkout summary so cart only reviews bag
    if (spec.fileName === 'cart.html') {
      sanitizedPage.sections = sanitizedPage.sections.filter((s) => s.type !== 'checkout-summary');
      const hasCart = sanitizedPage.sections.some((s) => s.type === 'cart-summary');
      if (!hasCart) {
        const footerIdx = sanitizedPage.sections.findIndex((s) => s.type === 'footer');
        const cartSection = {
          id: 'sec_cart_summary_auto',
          type: 'cart-summary',
          name: 'Cart Summary',
          props: {
            title: 'Your Selected Artifacts',
            emptyCartMessage: 'Your shopping bag is currently empty.',
            checkoutButtonText: 'Proceed to Secure Checkout',
          },
          styles: {},
          children: [],
        };
        if (footerIdx !== -1) {
          sanitizedPage.sections.splice(footerIdx, 0, cartSection as any);
        } else {
          sanitizedPage.sections.push(cartSection as any);
        }
      }
    }

    // Ensure checkout summary is on checkout.html
    if (spec.fileName === 'checkout.html') {
      const hasCheckout = sanitizedPage.sections.some((s) => s.type === 'checkout-summary');
      if (!hasCheckout) {
        const footerIdx = sanitizedPage.sections.findIndex((s) => s.type === 'footer');
        const checkoutSection = {
          id: 'sec_checkout_summary_auto',
          type: 'checkout-summary',
          name: 'Checkout Summary',
          props: {
            title: 'Complete SellerHub Order',
          },
          styles: {},
          children: [],
        };
        if (footerIdx !== -1) {
          sanitizedPage.sections.splice(footerIdx, 0, checkoutSection as any);
        } else {
          sanitizedPage.sections.push(checkoutSection as any);
        }
      }
    }

    // 2. Render Page using React static markup
    const rawMarkup = safeRenderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: sanitizedPage,
        theme: blueprint.theme,
        dataContext: dataContext as any,
        interactive: false,
      })
    );

    // Strip internal builder attributes for clean, lightweight production HTML
    const renderedMarkup = cleanBuilderAttributes(rawMarkup);

    // 3. Wrap in full HTML5 document
    const fullHtml = wrapHtmlDocument({
      title: formatBrowserTabTitle({
        pageTitle: sanitizedPage.title,
        seoTitle: sanitizedPage.seo?.title,
        storeName: blueprint.store.name,
        storeSlug: blueprint.store.slug || '',
        pageName: sanitizedPage.name || spec.defaultTitle,
        pagePath: sanitizedPage.path || spec.pagePath,
        category: blueprint.store.category,
      }),
      description: sanitizedPage.seo?.description || `${blueprint.store.name} — ${spec.defaultTitle}`,
      bodyHtml: renderedMarkup,
      storeName: blueprint.store.name,
      logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
      faviconUrl: effectiveStoreFavicon,
      assetManifest,
      theme: blueprint.theme,
      page: sanitizedPage,
      storeSlug: blueprint.store.slug || '',
    });

    // 4. Write to disk
    const targetPath = path.join(outputDir, spec.fileName);
    fs.writeFileSync(targetPath, fullHtml, 'utf-8');
    generatedFiles.push(spec.fileName);
  }

  // 5. Generate Customer Auth Pages (login.html, register.html, account.html)
  for (const authSpec of AUTH_PAGES) {
    let authPageModel = blueprint.pages.find((p) => p.path === authSpec.pagePath || p.id === `page_${authSpec.fileName.replace('.html', '')}`);
    const fallbackAuthModel = createFallbackPageModel(
      authSpec,
      blueprint.store.name,
      assetManifest?.logoAssetHref || (masterHeader?.props?.logoUrl as string) || effectiveStoreLogo
    );
    if (!authPageModel) {
      authPageModel = fallbackAuthModel;
    }
    const sanitizedAuthPage: PageModel = JSON.parse(JSON.stringify(authPageModel));

    // On account.html, replace the static builder placeholder ('user-account') with the full interactive portal ('sec_auth_account')
    if (authSpec.fileName === 'account.html') {
      const fullAccountSection = fallbackAuthModel.sections.find((s) => s.id === 'sec_auth_account');
      const hasFullAccount = sanitizedAuthPage.sections.some((s) => s.id === 'sec_auth_account');
      if (fullAccountSection && !hasFullAccount) {
        const placeholderIdx = sanitizedAuthPage.sections.findIndex((s) => s.type === 'user-account');
        if (placeholderIdx !== -1) {
          sanitizedAuthPage.sections.splice(placeholderIdx, 1, JSON.parse(JSON.stringify(fullAccountSection)));
        } else {
          const footerIdx = sanitizedAuthPage.sections.findIndex((s) => s.type === 'footer');
          if (footerIdx !== -1) {
            sanitizedAuthPage.sections.splice(footerIdx, 0, JSON.parse(JSON.stringify(fullAccountSection)));
          } else {
            sanitizedAuthPage.sections.push(JSON.parse(JSON.stringify(fullAccountSection)));
          }
        }
      }
    }

    // Ensure header, footer, and announcement bar are synchronized on auth pages
    syncPageMasterChrome(sanitizedAuthPage, masterHeader, masterFooter, masterAnnouncement, blueprint);

    const rawAuthMarkup = safeRenderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: sanitizedAuthPage,
        theme: blueprint.theme,
        dataContext: dataContext as any,
        interactive: false,
      })
    );
    const renderedAuthMarkup = cleanBuilderAttributes(rawAuthMarkup);

    let authExtraHead: string | undefined = undefined;
    if (authSpec.fileName === 'login.html') {
      authExtraHead = `<!-- Canonical Auth Shim: Directs to unified SellerHub Auth Modal -->
  <script>
    (function() {
      try {
        var params = new URLSearchParams(window.location.search);
        var redirect = params.get('redirect') || '';
        var target = redirect ? (redirect.split('?')[0] + '?auth=signin&redirect=' + encodeURIComponent(redirect)) : 'index.html?auth=signin';
        window.location.replace(target);
      } catch (e) {
        window.location.replace('index.html?auth=signin');
      }
    })();
  </script>`;
    } else if (authSpec.fileName === 'register.html') {
      authExtraHead = `<!-- Canonical Auth Shim: Directs to unified SellerHub Auth Modal -->
  <script>
    (function() {
      try {
        var params = new URLSearchParams(window.location.search);
        var redirect = params.get('redirect') || '';
        var target = redirect ? (redirect.split('?')[0] + '?auth=register&redirect=' + encodeURIComponent(redirect)) : 'index.html?auth=register';
        window.location.replace(target);
      } catch (e) {
        window.location.replace('index.html?auth=register');
      }
    })();
  </script>`;
    }

    const fullAuthHtml = wrapHtmlDocument({
      title: formatBrowserTabTitle({
        pageTitle: sanitizedAuthPage.title,
        seoTitle: sanitizedAuthPage.seo?.title,
        storeName: blueprint.store.name,
        storeSlug: blueprint.store.slug || '',
        pageName: authSpec.defaultTitle,
        pagePath: authSpec.pagePath,
        category: blueprint.store.category,
      }),
      description: sanitizedAuthPage.seo?.description || `${blueprint.store.name} customer portal`,
      bodyHtml: renderedAuthMarkup,
      storeName: blueprint.store.name,
      logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
      faviconUrl: effectiveStoreFavicon,
      assetManifest,
      theme: blueprint.theme,
      page: sanitizedAuthPage,
      storeSlug: blueprint.store.slug || '',
      extraHead: authExtraHead,
    });
    fs.writeFileSync(path.join(outputDir, authSpec.fileName), fullAuthHtml, 'utf-8');
    generatedFiles.push(authSpec.fileName);
  }

  // 6. Generate Policy and Legal Pages (privacy.html, transit-insurance.html, terms.html, custom sections)
  let rawPolicies = dataSnapshot.settings?.policies || {};
  if (typeof rawPolicies === 'string') {
    try {
      rawPolicies = JSON.parse(rawPolicies);
    } catch {
      rawPolicies = {};
    }
  }
  const normalizedPolicies = normalizePolicyHub(rawPolicies);

  const defaultPrivacyContent = `
    <h2>1. Commitment to User Privacy & SellerHub Security</h2>
    <p>At ${blueprint.store.name}, we honor the sacred trust placed in us by users and collectors across India and globally. This Privacy Policy outlines our uncompromising protocols for collecting, safeguarding, and utilizing your personal and transaction data.</p>
    <h2>2. Direct Data Collection & SellerHub Safeguards</h2>
    <p>We collect essential user information required solely to authenticate orders, coordinate express air transit, and provide bespoke consultations. This includes your name, shipping address, contact email, and mobile telephone number.</p>
    <h2>3. 256-Bit Encrypted Transactions & Zero Data Commercialization</h2>
    <p>We do not store your payment card numbers, CVVs, or UPI PINs. All financial settlements are tokenized and processed through PCI-DSS certified gateways utilizing 256-bit AES cryptographic protocols. Under no circumstances is your personal information sold, leased, or transferred to third-party marketing entities.</p>
    <h2>4. User Privacy Rights & Data Erasure</h2>
    <p>You retain absolute sovereignty over your profile. At any time, you may request complete data portability or immediate erasure of your customer account by contacting our atelier support.</p>
  `;

  const defaultTransitInsuranceContent = `
    <h2>1. Comprehensive SellerHub Transit Insurance</h2>
    <p>Every handcrafted artifact dispatched from ${blueprint.store.name} is protected by end-to-end, comprehensive transit insurance from the moment it leaves our atelier until it is securely delivered into your hands.</p>
    <h2>2. Coverage for Breakage, Loss & Courier Perils</h2>
    <p>Because artisanal metallurgical castings, fragile pottery, and handloom silks are irreplaceable generational creations, our transit policy covers 100% of the invoice valuation against transit impact, accidental breakage, pilferage, and non-delivery during transit.</p>
    <h2>3. Secure Inspection & Video Verification Protocol</h2>
    <p>Upon receiving your sovereign consignment, we recommend inspecting the external GI security seal. In the rare event of parcel tampering or internal damage during air courier transit, simply record a brief video while unboxing and alert our concierge within 48 hours.</p>
    <h2>4. Zero-Hassle Replacement or Immediate Full Refund</h2>
    <p>Once verified, we immediately commission our master artisans to sculpt a prioritized replacement or issue a 100% full reimbursement to your original payment method with zero deductions.</p>
  `;

  const defaultTermsContent = `
    <h2>1. Atelier Terms & Generational Handcrafted Provenance</h2>
    <p>Welcome to ${blueprint.store.name}. By commissioning or acquiring artisanal goods through this storefront, you agree to these Terms of Service. Each creation is handcrafted by guild artisans using traditional Indian techniques; minor natural variations in patina, weave, and texture celebrate authentic artisan provenance.</p>
    <h2>2. Order Confirmation & Secure Settlement</h2>
    <p>Orders are confirmed upon successful authorization of payment via our encrypted gateway. All pricing is inclusive of applicable GST and artisanal origin documentation.</p>
    <h2>3. Insured Dispatch Timelines</h2>
    <p>Ready-to-ship heritage artifacts are dispatched within 24 to 48 hours. Bespoke commissions or custom handloom yardage require dedicated artisanal crafting timelines as noted on the product provenance card.</p>
    <h2>4. Governing Law & SellerHub Concierge Resolution</h2>
    <p>These terms are governed by the laws of India. Any disputes shall be addressed amicably through our dedicated artisan concierge before formal mediation in Jaipur, Rajasthan.</p>
  `;

  const hasCustomPrivacy = Boolean(rawPolicies.privacyContent || rawPolicies.privacy || (Array.isArray(rawPolicies.privacyClauses) && rawPolicies.privacyClauses.length > 0));
  const hasCustomTransit = Boolean(rawPolicies.transitContent || rawPolicies.transitInsurance || rawPolicies.transit || (Array.isArray(rawPolicies.transitClauses) && rawPolicies.transitClauses.length > 0));
  const hasCustomTerms = Boolean(rawPolicies.termsContent || rawPolicies.terms || (Array.isArray(rawPolicies.termsClauses) && rawPolicies.termsClauses.length > 0));

  const policyContentMap: Record<string, { title: string; html: string }> = {
    'privacy.html': {
      title: normalizedPolicies.privacyTitle || 'Privacy Policy & User Data Protection',
      html: hasCustomPrivacy
        ? (normalizedPolicies.privacy || formatPolicyToHtml(rawPolicies.privacy || ''))
        : defaultPrivacyContent,
    },
    'transit-insurance.html': {
      title: normalizedPolicies.transitTitle || 'Transit Insurance & Secure Dispatch',
      html: hasCustomTransit
        ? (normalizedPolicies.transitInsurance || formatPolicyToHtml(rawPolicies.transitInsurance || rawPolicies.transit || ''))
        : defaultTransitInsuranceContent,
    },
    'terms.html': {
      title: normalizedPolicies.termsTitle || 'Terms of Service & Atelier Conditions',
      html: hasCustomTerms
        ? (normalizedPolicies.terms || formatPolicyToHtml(rawPolicies.terms || ''))
        : defaultTermsContent,
    },
  };

  const draftStatusByFile: Record<string, string | undefined> = {
    'privacy.html': normalizedPolicies.privacyStatus,
    'transit-insurance.html': normalizedPolicies.transitStatus,
    'terms.html': normalizedPolicies.termsStatus,
  };

  for (const polSpec of POLICY_PAGES) {
    const config = policyContentMap[polSpec.fileName];
    // Draft sections are not published to buyers (and stale files from a previous live version are removed).
    if (config && draftStatusByFile[polSpec.fileName] === 'draft') {
      try {
        fs.rmSync(path.join(outputDir, polSpec.fileName), { force: true });
      } catch {}
      continue;
    }
    if (config) {
      const policyModel = createPolicyPageModel({
        fileName: polSpec.fileName,
        pagePath: polSpec.pagePath,
        defaultTitle: polSpec.defaultTitle,
        storeName: blueprint.store.name,
        logoUrl: blueprint.store.logoUrl,
        policyTitle: config.title,
        policyHtml: config.html,
      });
      syncPageMasterChrome(policyModel, masterHeader, masterFooter, masterAnnouncement, blueprint);

      const rawPolMarkup = safeRenderToStaticMarkup(
        React.createElement(PageRenderer, {
          page: policyModel,
          theme: blueprint.theme,
          dataContext: dataContext as any,
          interactive: false,
        })
      );
      const renderedPolMarkup = cleanBuilderAttributes(rawPolMarkup);
      const fullPolHtml = wrapHtmlDocument({
        title: `${blueprint.store.name} — ${config.title}`,
        description: `Official ${config.title} for ${blueprint.store.name}.`,
        bodyHtml: renderedPolMarkup,
        storeName: blueprint.store.name,
        logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
        faviconUrl: effectiveStoreFavicon,
        assetManifest,
        theme: blueprint.theme,
        page: policyModel,
        storeSlug: blueprint.store.slug || '',
      });
      fs.writeFileSync(path.join(outputDir, polSpec.fileName), fullPolHtml, 'utf-8');
      if (!generatedFiles.includes(polSpec.fileName)) {
        generatedFiles.push(polSpec.fileName);
      }
    }
  }

  // 7. Generate HTML pages for all live custom policy sections (plus legacy rawPolicies.custom)
  const customSectionsToBuild = [...(normalizedPolicies.customSections || [])].filter(
    (sec) => sec.status !== 'draft'
  );
  if (customSectionsToBuild.length === 0 && rawPolicies.custom && (rawPolicies.custom.content || rawPolicies.custom.title)) {
    customSectionsToBuild.push({
      id: 'custom_legacy',
      title: rawPolicies.custom.title || 'Special Atelier Provision',
      slug: 'custom-policy',
      icon: '✨',
      status: 'live',
      content: rawPolicies.custom.content || 'Custom policy provisions for orders.',
      clauses: [],
      showInFooter: true,
    });
  }

  for (const customSec of customSectionsToBuild) {
    const safeSlug = sanitizePolicySlug(customSec.slug, customSec.title);
    const fileName = `${safeSlug}.html`;
    const customTitle = customSec.title || 'Special Policy Provision';
    const customHtml = buildPolicyHtmlFromDoc(customSec.content, customSec.clauses || []);
    const customModel = createPolicyPageModel({
      fileName,
      pagePath: `/${safeSlug}`,
      defaultTitle: customTitle,
      storeName: blueprint.store.name,
      logoUrl: blueprint.store.logoUrl,
      policyTitle: customTitle,
      policyHtml: customHtml || '<p>Custom policy provisions for orders.</p>',
    });
    syncPageMasterChrome(customModel, masterHeader, masterFooter, masterAnnouncement, blueprint);
    const rawCustomMarkup = safeRenderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: customModel,
        theme: blueprint.theme,
        dataContext: dataContext as any,
        interactive: false,
      })
    );
    const renderedCustomMarkup = cleanBuilderAttributes(rawCustomMarkup);
    const fullCustomHtml = wrapHtmlDocument({
      title: `${blueprint.store.name} — ${customTitle}`,
      description: `Official ${customTitle} for ${blueprint.store.name}.`,
      bodyHtml: renderedCustomMarkup,
      storeName: blueprint.store.name,
      logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
      faviconUrl: effectiveStoreFavicon,
      assetManifest,
      theme: blueprint.theme,
      page: customModel,
      storeSlug: blueprint.store.slug || '',
    });
    fs.writeFileSync(path.join(outputDir, fileName), fullCustomHtml, 'utf-8');
    if (!generatedFiles.includes(fileName)) {
      generatedFiles.push(fileName);
    }
  }

  // 8. Generate HTML pages for all seller-created custom pages in blueprint.pages
  const knownRoutes = new Set([
    ...REQUIRED_PAGES.map((p) => p.pagePath.toLowerCase()),
    ...AUTH_PAGES.map((p) => p.pagePath.toLowerCase()),
    ...POLICY_PAGES.map((p) => p.pagePath.toLowerCase()),
  ]);
  for (const extraPage of blueprint.pages) {
    const rawPath = String(extraPage.path || '').trim();
    const normPath = rawPath.toLowerCase();
    if (!rawPath || knownRoutes.has(normPath)) continue;
    const derivedSlug = rawPath
      .replace(/^\/+/, '')
      .replace(/\.html$/i, '')
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase();
    if (!derivedSlug) continue;
    const fileName = `${derivedSlug}.html`;
    if (generatedFiles.includes(fileName)) continue;

    const sanitizedExtraPage: PageModel = JSON.parse(JSON.stringify(extraPage));
    if (derivedSlug === 'wishlist') {
      const accountTemplatePage = createFallbackPageModel(
        { fileName: 'account.html', pagePath: '/account', defaultTitle: 'Saved Wishlist' },
        blueprint.store.name,
        blueprint.store.logoUrl
      );
      const fullAccountSection = accountTemplatePage.sections.find((s) => s.id === 'sec_auth_account');
      if (fullAccountSection && !sanitizedExtraPage.sections.some((s) => s.id === 'sec_auth_account')) {
        const placeholderIdx = sanitizedExtraPage.sections.findIndex((s) => s.type === 'user-account');
        if (placeholderIdx !== -1) {
          sanitizedExtraPage.sections.splice(placeholderIdx, 1, JSON.parse(JSON.stringify(fullAccountSection)));
        }
      }
    }
    syncPageMasterChrome(sanitizedExtraPage, masterHeader, masterFooter, masterAnnouncement, blueprint);

    const rawExtraMarkup = safeRenderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: sanitizedExtraPage,
        theme: blueprint.theme,
        dataContext: dataContext as any,
        interactive: false,
      })
    );
    const renderedExtraMarkup = cleanBuilderAttributes(rawExtraMarkup);
    const fullExtraHtml = wrapHtmlDocument({
      title: formatBrowserTabTitle({
        pageTitle: sanitizedExtraPage.title,
        seoTitle: sanitizedExtraPage.seo?.title,
        storeName: blueprint.store.name,
        storeSlug: blueprint.store.slug || '',
        pageName: sanitizedExtraPage.name || derivedSlug,
        pagePath: sanitizedExtraPage.path,
        category: blueprint.store.category,
      }),
      description: sanitizedExtraPage.seo?.description || `${blueprint.store.name} page`,
      bodyHtml: renderedExtraMarkup,
      storeName: blueprint.store.name,
      logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
      faviconUrl: effectiveStoreFavicon,
      assetManifest,
      theme: blueprint.theme,
      page: sanitizedExtraPage,
      storeSlug: blueprint.store.slug || blueprint.store.id || '',
    });
    fs.writeFileSync(path.join(outputDir, fileName), fullExtraHtml, 'utf-8');
    generatedFiles.push(fileName);
  }

  // 9. Ensure canonical companion pages (`story.html` and `wishlist.html`) exist on disk & cloud
  // even when blueprint.pages didn't explicitly create `/story` or `/wishlist`, so Hero/Nav links never 404.
  const ensureAliasHtmlFile = (
    targetFile: string,
    pagePath: string,
    defaultTitle: string,
    sourceFallbackFile: string
  ) => {
    const destPath = path.join(outputDir, targetFile);
    if (fs.existsSync(destPath)) return;

    const explicitAliasPage = blueprint.pages.find(
      (p) =>
        p.path?.toLowerCase() === pagePath ||
        p.id === `page_${targetFile.replace('.html', '')}`
    );

    if (explicitAliasPage) {
      const sanitizedAlias: PageModel = JSON.parse(JSON.stringify(explicitAliasPage));
      syncPageMasterChrome(sanitizedAlias, masterHeader, masterFooter, masterAnnouncement, blueprint);
      const rawAliasMarkup = safeRenderToStaticMarkup(
        React.createElement(PageRenderer, {
          page: sanitizedAlias,
          theme: blueprint.theme,
          dataContext: dataContext as any,
          interactive: false,
        })
      );
      const renderedAliasMarkup = cleanBuilderAttributes(rawAliasMarkup);
      const fullAliasHtml = wrapHtmlDocument({
        title: formatBrowserTabTitle({
          pageTitle: sanitizedAlias.title,
          seoTitle: sanitizedAlias.seo?.title,
          storeName: blueprint.store.name,
          storeSlug: blueprint.store.slug || '',
          pageName: sanitizedAlias.name || defaultTitle,
          pagePath: sanitizedAlias.path || pagePath,
          category: blueprint.store.category,
        }),
        description: sanitizedAlias.seo?.description || `${blueprint.store.name} — ${defaultTitle}`,
        bodyHtml: renderedAliasMarkup,
        storeName: blueprint.store.name,
        logoUrl: masterHeader?.props.logoUrl || effectiveStoreLogo,
        faviconUrl: effectiveStoreFavicon,
        assetManifest,
        theme: blueprint.theme,
        page: sanitizedAlias,
        storeSlug: blueprint.store.slug || blueprint.store.id || '',
      });
      fs.writeFileSync(destPath, fullAliasHtml, 'utf-8');
      return;
    }

    const fallbackSourcePath = path.join(outputDir, sourceFallbackFile);
    if (fs.existsSync(fallbackSourcePath)) {
      fs.copyFileSync(fallbackSourcePath, destPath);
    }
  };

  ensureAliasHtmlFile('story.html', '/story', 'Our Story & Heritage', 'about.html');
  ensureAliasHtmlFile('wishlist.html', '/wishlist', 'Saved Wishlist', 'account.html');

  return generatedFiles;
}
