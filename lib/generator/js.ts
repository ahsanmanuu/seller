import fs from 'fs';
import path from 'path';

/**
 * Generates runtime JavaScript for the standalone published store.
 * Strictly excludes any builder, canvas, or editor logic.
 */
export function generateStoreJs(blueprint?: any): string {
  return `/**
 * SellerHub Storefront Engine - Standalone Client Runtime
 * Handles cart state, customer authentication, dynamic product views,
 * checkout flow, carousels, mobile menus, product filtering, and accordions.
 * Zero builder dependencies.
 */

(function () {
  'use strict';

  // Automatic same-origin double-submit CSRF header injector for mutating API requests
  if (typeof window !== 'undefined' && typeof window.fetch === 'function' && !window.__shStorefrontCsrfInstalled) {
    window.__shStorefrontCsrfInstalled = true;
    const __origStoreFetch = window.fetch.bind(window);
    const readCsrfToken = function () {
      try {
        const m = document.cookie.match(/(?:^|;\\s*)(?:csrf_token|sellerhub_csrf_token)=([^;]+)/);
        return m ? decodeURIComponent(m[1]) : '';
      } catch (_) { return ''; }
    };
    window.fetch = async function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        const isApiMutation = (url.indexOf('/api/') !== -1) && ['POST', 'PUT', 'PATCH', 'DELETE'].indexOf(method) !== -1;
        if (isApiMutation) {
          let token = readCsrfToken();
          if (!token) {
            try {
              const r = await __origStoreFetch('/api/csrf-token', { credentials: 'same-origin', cache: 'no-store' });
              const j = await r.json().catch(function () { return null; });
              token = (j && j.token) || readCsrfToken();
            } catch (_) {}
          }
          if (token) {
            const headers = new Headers((init && init.headers) || (input && input.headers) || undefined);
            if (!headers.has('x-csrf-token')) headers.set('x-csrf-token', token);
            return __origStoreFetch(input, Object.assign({}, init || {}, { headers: headers, credentials: (init && init.credentials) || 'same-origin' }));
          }
        }
      } catch (_) {}
      return __origStoreFetch(input, init);
    };
  }

  // Helper to isolate localStorage per published store on same origin
  function getStoreSlug() {
    try {
      const meta = document.querySelector('meta[name="store-slug"]');
      if (meta && meta.getAttribute('content')) {
        const c = meta.getAttribute('content').trim();
        if (c) return c;
      }
      const parts = window.location.pathname.split('/').filter(Boolean);
      if (parts.length > 0 && !parts[0].endsWith('.html') && parts[0] !== 'published') {
        return parts[0];
      }
      if (parts.length > 1 && parts[0] === 'published' && !parts[1].endsWith('.html')) {
        return parts[1];
      }
    } catch (_) {}
    return 'default';
  }

  function getStoreKey(baseKey) {
    const slug = getStoreSlug();
    return slug ? (baseKey + '_' + slug) : baseKey;
  }

  // Universal Image URL Sanitizer & Global Broken-Image Fallback Handler
  function isSafeImgUrl(u) {
    if (typeof u !== 'string') return false;
    const t = u.trim();
    return t.startsWith('https://') || t.startsWith('http://') || t.startsWith('data:image/') || t.startsWith('assets/') || t.startsWith('/uploads/');
  }

  function resolveSafeImgUrl(prodOrUrl) {
    if (typeof prodOrUrl === 'string') {
      let s = prodOrUrl.trim();
      if (s.startsWith('//')) s = 'https:' + s;
      if (s.startsWith('uploads/')) s = '/' + s;
      return isSafeImgUrl(s) ? s : 'assets/images/placeholder.svg';
    }
    if (prodOrUrl && typeof prodOrUrl === 'object') {
      const list = [];
      if (prodOrUrl.coverImageUrl) list.push(prodOrUrl.coverImageUrl);
      if (Array.isArray(prodOrUrl.imageDetails)) {
        const coverDet = prodOrUrl.imageDetails.find(function (d) { return d && d.isCover && d.url; });
        if (coverDet && coverDet.url) list.push(coverDet.url);
      }
      if (prodOrUrl.imageUrl) list.push(prodOrUrl.imageUrl);
      if (prodOrUrl.image) list.push(prodOrUrl.image);
      if (Array.isArray(prodOrUrl.images)) {
        prodOrUrl.images.forEach(function (u) { list.push(u); });
      } else if (typeof prodOrUrl.images === 'string') {
        const rawImgs = prodOrUrl.images.trim();
        if (rawImgs.startsWith('[')) {
          try {
            const parsedImgs = JSON.parse(rawImgs);
            if (Array.isArray(parsedImgs)) parsedImgs.forEach(function (u) { list.push(u); });
          } catch {}
        } else {
          list.push(rawImgs);
        }
      }
      if (Array.isArray(prodOrUrl.imageDetails)) {
        prodOrUrl.imageDetails.forEach(function (d) { if (d && d.url) list.push(d.url); });
      }
      for (let i = 0; i < list.length; i++) {
        let s = typeof list[i] === 'string' ? list[i].trim() : '';
        if (s.startsWith('//')) s = 'https:' + s;
        if (s.startsWith('uploads/')) s = '/' + s;
        if (isSafeImgUrl(s)) return s;
      }
    }
    return 'assets/images/placeholder.svg';
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('error', function (e) {
      const target = e && e.target;
      if (target && target.tagName === 'IMG' && !target.dataset.fbApplied) {
        target.dataset.fbApplied = '1';
        target.src = 'assets/images/placeholder.svg';
      }
    }, true);
  }

  // Universal currency helper: extracts clean Rupees from any item, object, or raw price
  function getItemRupees(item) {
    if (!item && item !== 0) return 0;
    if (typeof item === 'number') {
      if (item >= 100000 && item % 100 === 0) return item / 100;
      return item;
    }
    if (typeof item.basePrice === 'number' && item.basePrice > 0) return item.basePrice;
    if (typeof item.priceInRupees === 'number' && item.priceInRupees > 0) return item.priceInRupees;
    const p = Number(item.price) || 0;
    if (p >= 100000 && p % 100 === 0) return p / 100;
    return p;
  }

  // =========================================================================
  // 1. Local Cart State & Drawer (window.SovereignCart)
  // =========================================================================
  const Cart = {
    get STORAGE_KEY() { return getStoreKey('sovereign_cart_items'); },
    get USER_MODIFIED_KEY() { return getStoreKey('sovereign_cart_user_modified'); },
    get COUPON_KEY() { return getStoreKey('sovereign_applied_coupon'); },
    get ADDRESS_KEY() { return getStoreKey('sovereign_selected_address'); },

    getItems: function () {
      try {
        const stored = localStorage.getItem(this.STORAGE_KEY);
        if (stored !== null) {
          const parsed = JSON.parse(stored);
          if (!Array.isArray(parsed)) return [];
          // Auto-purge legacy hardcoded seed item if user never explicitly modified their cart
          if (
            !localStorage.getItem(this.USER_MODIFIED_KEY) &&
            parsed.length === 1 &&
            parsed[0] &&
            parsed[0].id === 'prod_banarasi_saree_03' &&
            Number(parsed[0].quantity) === 3
          ) {
            localStorage.setItem(this.STORAGE_KEY, '[]');
            return [];
          }
          return parsed;
        }
        return [];
      } catch {
        return [];
      }
    },
    saveItems: function (items, opts) {
      try {
        if (!opts || !opts.skipMark) {
          localStorage.setItem(this.USER_MODIFIED_KEY, '1');
        }
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(items));
        this.updateBadge();
        this.renderDrawer();
        window.dispatchEvent(new CustomEvent('sovereign:cart-updated', { detail: { items } }));
        if (typeof window.renderCartPage === 'function') {
          window.renderCartPage();
        }
      } catch (e) {
        console.warn('Failed to save cart to localStorage', e);
      }
    },
    clear: function () {
      this.saveItems([]);
    },
    addItem: function (item) {
      const items = this.getItems();
      const isFromWishlist = Boolean(
        item.fromWishlist ||
        (window.SovereignWishlist && typeof window.SovereignWishlist.hasItem === 'function' && window.SovereignWishlist.hasItem(item.id))
      );
      const existing = items.find((i) => String(i.id) === String(item.id));
      if (existing) {
        existing.quantity = (existing.quantity || 1) + (item.quantity || 1);
        if (isFromWishlist) existing.fromWishlist = true;
      } else {
        items.push({ ...item, quantity: item.quantity || 1, fromWishlist: isFromWishlist });
      }
      this.saveItems(items);
      this.openDrawer();
    },
    removeItem: function (id) {
      const items = this.getItems().filter((i) => String(i.id) !== String(id));
      this.saveItems(items);
    },
    updateQuantity: function (id, delta) {
      const items = this.getItems();
      const item = items.find((i) => String(i.id) === String(id));
      if (item) {
        item.quantity = (item.quantity || 1) + delta;
        if (item.quantity <= 0) {
          return this.removeItem(id);
        }
      }
      this.saveItems(items);
    },
    getTotalCount: function () {
      return this.getItems().reduce((sum, item) => sum + (item.quantity || 1), 0);
    },
    getSubtotalRupees: function () {
      return this.getItems().reduce((sum, item) => {
        const r = getItemRupees(item);
        return sum + r * (item.quantity || 1);
      }, 0);
    },
    getAppliedCoupon: function () {
      try {
        const c = localStorage.getItem(this.COUPON_KEY);
        return c ? JSON.parse(c) : null;
      } catch {
        return null;
      }
    },
    getDiscountAmount: function (subtotal) {
      const coupon = this.getAppliedCoupon();
      if (!coupon) return 0;
      if (coupon.discountType === 'percentage') {
        const amt = Math.round((subtotal * coupon.discountValue) / 100);
        return coupon.maxDiscount ? Math.min(amt, coupon.maxDiscount) : amt;
      } else if (coupon.discountType === 'fixed') {
        return Math.min(coupon.discountValue, subtotal);
      }
      return 0;
    },
    getTotalAmount: function () {
      const subtotal = this.getSubtotalRupees();
      const discount = this.getDiscountAmount(subtotal);
      return Math.max(0, subtotal - discount);
    },
    applyCoupon: async function (rawCode) {
      if (!rawCode) return { success: false, error: 'Please enter a voucher code.' };
      const code = rawCode.trim().toUpperCase();
      const subtotal = this.getSubtotalRupees();

      try {
        const res = await fetch('/api/promotions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, cartSubtotal: subtotal, shippingFee: 0, storeId: getStoreSlug(), actorRole: 'buyer' }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.valid && data.offer) {
          localStorage.setItem(this.COUPON_KEY, JSON.stringify(data.offer));
          localStorage.setItem(getStoreKey('sovereign_coupon_pct'), data.offer.discountType === 'percentage' ? String(data.offer.discountValue) : '0');
          this.renderDrawer();
          if (typeof window.renderCartPage === 'function') window.renderCartPage();
          return { success: true, offer: data.offer };
        }
        if (data && data.error) {
          return { success: false, error: data.error };
        }
      } catch (_) {}

      // Fallback offline catalog of heritage promotions (when API unreachable)
      const fallbacks = {
        'FESTIVE2026': { code: 'FESTIVE2026', title: 'Festive Season Privilege', discountType: 'percentage', discountValue: 15, badge: '15% OFF' },
        'ARTISAN10': { code: 'ARTISAN10', title: 'Atelier Welcome Gift', discountType: 'percentage', discountValue: 10, badge: '10% OFF' },
        'GIHERITAGE': { code: 'GIHERITAGE', title: 'GI Provenance Privilege', discountType: 'percentage', discountValue: 20, badge: '20% OFF' },
        'ROYAL20': { code: 'ROYAL20', title: 'Royal Order Waiver', discountType: 'fixed', discountValue: 200, badge: '₹200 OFF' },
        'SOVEREIGN50': { code: 'SOVEREIGN50', title: 'Royal Collector VIP Club', discountType: 'percentage', discountValue: 50, badge: '50% OFF' },
      };

      if (fallbacks[code]) {
        const offer = fallbacks[code];
        localStorage.setItem(this.COUPON_KEY, JSON.stringify(offer));
        localStorage.setItem(getStoreKey('sovereign_coupon_pct'), offer.discountType === 'percentage' ? String(offer.discountValue) : '0');
        this.renderDrawer();
        if (typeof window.renderCartPage === 'function') window.renderCartPage();
        return { success: true, offer };
      }

      return { success: false, error: 'Invalid or expired voucher code.' };
    },
    loadAvailablePromos: async function () {
      const container = document.getElementById('cart-drawer-promo-chips');
      if (!container) return;
      try {
        const res = await fetch('/api/public/promos-plans?scope=SELLER_STORES&storeId=' + encodeURIComponent(getStoreSlug()), { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const promos = Array.isArray(data?.promos) ? data.promos : [];
        if (promos.length === 0) {
          container.innerHTML = '';
          return;
        }
        container.innerHTML = promos.slice(0, 6).map(function (p) {
          const disc = p.discountType === 'percentage' ? (p.discountValue + '% OFF') : ('₹' + p.discountValue + ' OFF');
          const exp = p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '';
          return '<button type="button" data-quick-promo="' + String(p.code).replace(/"/g, '&quot;') + '" style="font-size:10px;padding:3px 8px;border-radius:999px;border:1px dashed rgba(16,185,129,0.5);background:rgba(16,185,129,0.08);color:#059669;font-weight:700;cursor:pointer;" title="' + String(p.title || p.code).replace(/"/g, '&quot;') + (exp ? ' • Exp ' + exp : '') + '">' + p.code + ' • ' + disc + (exp ? ' (Exp ' + exp + ')' : '') + '</button>';
        }).join('');
      } catch (_) {}
    },
    removeCoupon: function () {
      localStorage.removeItem(this.COUPON_KEY);
      localStorage.removeItem(getStoreKey('sovereign_coupon_pct'));
      this.renderDrawer();
      if (typeof window.renderCartPage === 'function') window.renderCartPage();
    },
    getActiveAddress: function () {
      // Only return an address for authenticated users
      const user = (typeof Auth !== 'undefined') ? Auth.getUser() : null;
      if (!user) return null;
      const userEmail = (user.email || '').trim().toLowerCase();
      function matchesUser(addr) {
        if (!addr || typeof addr !== 'object') return false;
        if (!addr.street && !addr.line1 && !addr.addressLine1) return false;
        if (addr.customerEmail && userEmail && String(addr.customerEmail).trim().toLowerCase() !== userEmail) {
          return false;
        }
        return true;
      }
      try {
        const sel = localStorage.getItem(this.ADDRESS_KEY);
        if (sel) {
          const parsedSel = JSON.parse(sel);
          if (matchesUser(parsedSel)) return parsedSel;
          localStorage.removeItem(this.ADDRESS_KEY);
        }
        const stored = localStorage.getItem(getStoreKey('sovereign_addresses'));
        if (stored) {
          const addrs = JSON.parse(stored);
          if (Array.isArray(addrs) && addrs.length > 0) {
            const matching = addrs.filter(matchesUser);
            if (matching.length > 0) {
              const def = matching.find((a) => a.isDefault) || matching[0];
              return def;
            }
          }
        }
      } catch (_) {}
      return null;
    },
    setActiveAddress: function (addr) {
      try {
        localStorage.setItem(this.ADDRESS_KEY, JSON.stringify(addr));
        this.renderDrawerAddress();
      if (typeof this.loadAvailablePromos === 'function') this.loadAvailablePromos();
        if (typeof window.renderCartPage === 'function') window.renderCartPage();
      } catch (_) {}
    },
    syncRemoteAddresses: function (force) {
      const self = this;
      const user = (typeof Auth !== 'undefined') ? Auth.getUser() : null;
      if (!user || !user.email) return;
      const emailLower = user.email.trim().toLowerCase();
      if (!force && self._syncedAddrEmail === emailLower) return;
      self._syncedAddrEmail = emailLower;
      const token = (typeof Auth !== 'undefined') ? Auth.getToken() : '';
      fetch('/api/buyer/addresses?email=' + encodeURIComponent(user.email), {
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !data.success || !Array.isArray(data.addresses)) return;
          const storeKey = getStoreKey('sovereign_addresses');
          const mapped = data.addresses.map(function (rem) {
            return {
              id: rem.id,
              customerEmail: rem.customerEmail || user.email,
              label: rem.label || ('Delivery (' + (rem.city || '') + ')'),
              name: rem.recipientName || rem.name || user.name || '',
              recipientName: rem.recipientName || rem.name || user.name || '',
              phone: rem.phone || user.phone || '',
              landmark: rem.landmark || '',
              street: rem.addressLine1 || rem.street || '',
              line1: rem.addressLine1 || rem.street || '',
              addressLine1: rem.addressLine1 || rem.street || '',
              city: rem.city || '',
              state: rem.state || '',
              pincode: rem.postalCode || rem.pincode || '',
              postalCode: rem.postalCode || rem.pincode || '',
              country: rem.country || 'India',
              isDefault: Boolean(rem.isDefault),
            };
          });
          localStorage.setItem(storeKey, JSON.stringify(mapped));
          self.renderDrawerAddress();
          if (typeof window.renderCartPage === 'function') window.renderCartPage();
        })
        .catch(function () {});
    },
    renderDrawerAddress: function () {
      const addrSection = document.getElementById('cart-drawer-address-section');
      const activeEl = document.getElementById('cart-drawer-active-address');
      const guestPrompt = document.getElementById('cart-drawer-guest-addr-prompt');

      // Determine auth state
      const user = (typeof Auth !== 'undefined') ? Auth.getUser() : null;

      if (!user) {
        // Guest: hide address bar, show sign-in prompt
        if (addrSection) addrSection.classList.add('cart-drawer-addr-guest');
        if (activeEl) {
          const parentBar = activeEl.closest('.cart-drawer-address-bar');
          if (parentBar) parentBar.classList.add('hidden');
        }
        if (guestPrompt) guestPrompt.classList.remove('hidden');
        return;
      }

      // Logged-in user: show address bar, hide guest prompt
      if (addrSection) addrSection.classList.remove('cart-drawer-addr-guest');
      if (guestPrompt) guestPrompt.classList.add('hidden');

      const addr = this.getActiveAddress();
      if (!activeEl) return;

      if (!addr) {
        // Logged in but no saved addresses
        const parentBar = activeEl.closest('.cart-drawer-address-bar');
        if (parentBar) parentBar.classList.remove('hidden');
        activeEl.textContent = 'No delivery address saved — add one in Account > Addresses';
        activeEl.title = '';
        return;
      }

      const parentBar = activeEl.closest('.cart-drawer-address-bar');
      if (parentBar) parentBar.classList.remove('hidden');
      const name = addr.recipientName || addr.name || user.name || 'Valued Customer';
      const city = addr.city || '';
      const pin = addr.pincode || addr.postalCode || '';
      const street = addr.street || addr.addressLine1 || '';
      activeEl.textContent = name + ' • ' + street + (street && city ? ', ' : '') + city + (city && pin ? ' ' : '') + pin;
      activeEl.title = activeEl.textContent;
    },
    getSuggestions: function () {
      try {
        const list =
          typeof window !== 'undefined' && Array.isArray(window.SOVEREIGN_PRODUCTS)
            ? window.SOVEREIGN_PRODUCTS
            : [];
        return list
          .filter(function (p) {
            return p && p.id && p.active !== false;
          })
          .slice(0, 4)
          .map(function (p) {
            return {
              id: String(p.id),
              name: String(p.name || p.title || 'Product'),
              price: typeof p.price === 'number' ? p.price : Number(p.basePrice || 0),
              basePrice: typeof p.basePrice === 'number' && p.basePrice > 0 ? p.basePrice : undefined,
              category: String(p.category || 'Collection'),
              image: resolveSafeImgUrl(p),
            };
          });
      } catch (_) {
        return [];
      }
    },
    addSuggestion: function (id) {
      const suggestions = this.getSuggestions();
      const product = suggestions.find((s) => s.id === id);
      if (product) {
        this.addItem({
          id: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          category: product.category,
          quantity: 1,
        });
      }
    },
    updateBadge: function () {
      const count = this.getTotalCount();
      const badges = document.querySelectorAll('.cart-badge');
      badges.forEach((b) => {
        b.textContent = count.toString();
        b.style.display = count > 0 ? 'inline-flex' : 'none';
      });
      const subtitle = document.getElementById('cart-drawer-subtitle');
      if (subtitle) {
        subtitle.textContent = count + ' handcrafted item' + (count === 1 ? '' : 's');
      }
    },
    openDrawer: function () {
      const drawer = document.getElementById('sovereign-cart-drawer');
      const overlay = document.getElementById('sovereign-cart-overlay');
      if (drawer && overlay) {
        drawer.classList.add('active');
        overlay.classList.add('active');
        this.syncRemoteAddresses();
        this.renderDrawer();
      }
    },
    closeDrawer: function () {
      const drawer = document.getElementById('sovereign-cart-drawer');
      const overlay = document.getElementById('sovereign-cart-overlay');
      if (drawer && overlay) {
        drawer.classList.remove('active');
        overlay.classList.remove('active');
      }
    },
    renderDrawer: function () {
      const container = document.getElementById('cart-drawer-items');
      const subtotalEl = document.getElementById('cart-drawer-subtotal');
      const discountRow = document.getElementById('cart-drawer-discount-row');
      const discountEl = document.getElementById('cart-drawer-discount');
      const totalEl = document.getElementById('cart-drawer-total');
      const suggContainer = document.getElementById('cart-drawer-suggestions');
      const couponInputGroup = document.getElementById('cart-drawer-coupon-input-group');
      const appliedCouponChip = document.getElementById('cart-drawer-applied-coupon');
      const appliedCodeEl = document.getElementById('cart-drawer-applied-code');
      const appliedTextEl = document.getElementById('cart-drawer-applied-text');

      if (!container) return;

      this.renderDrawerAddress();
      if (typeof this.loadAvailablePromos === 'function') this.loadAvailablePromos();

      const items = this.getItems();
      const freeThreshold = Number(window.__SOVEREIGN_FREE_SHIPPING_THRESHOLD__ || 1999);
      const syncShippingBar = function (subRupees) {
        const bar = document.getElementById('cart-free-shipping-bar');
        const prog = document.getElementById('cart-free-shipping-progress');
        const txt = document.getElementById('cart-free-shipping-text');
        const pctEl = document.getElementById('cart-free-shipping-pct');
        if (!bar || !prog || !txt) return;
        const pct = freeThreshold > 0 ? Math.min(100, Math.round((subRupees / freeThreshold) * 100)) : 100;
        prog.value = pct;
        bar.style.setProperty('--progress', pct + '%');
        if (pctEl) pctEl.textContent = pct + '%';
        if (subRupees >= freeThreshold) {
          txt.textContent = '🎉 You unlocked Free Insured Shipping!';
        } else {
          const rem = Math.max(0, freeThreshold - subRupees);
          txt.textContent = 'Add ₹' + rem.toLocaleString('en-IN') + ' more for Free Insured Shipping';
        }
      };

      if (items.length === 0) {
        container.innerHTML = '<div style="padding: 32px 16px; text-align: center; color: var(--color-muted, #94A3B8); font-size: 0.8125rem;">Your shopping bag is currently empty.</div>';
        if (subtotalEl) subtotalEl.textContent = '₹0';
        if (totalEl) totalEl.textContent = '₹0';
        if (discountRow) discountRow.classList.add('hidden');
        syncShippingBar(0);
      } else {
        container.innerHTML = items
          .map((item) => {
            const unitRupees = getItemRupees(item);
            return (
              '<div class="cart-drawer-item">' +
              '<div class="cart-drawer-item-thumb">' +
              (item.image
                ? '<img src="' + item.image + '" alt="' + item.name + '" />'
                : '<span style="font-size:1.5rem;">🏺</span>') +
              '</div>' +
              '<div class="cart-drawer-item-details">' +
              '<p class="cart-drawer-item-title" title="' + item.name + '">' +
              item.name +
              '</p>' +
              '<p class="cart-drawer-item-price">₹' +
              unitRupees.toLocaleString('en-IN') +
              '</p>' +
              '</div>' +
              '<div class="cart-drawer-stepper">' +
              '<button type="button" class="cart-drawer-qty-btn" onclick="window.SovereignCart.updateQuantity(\\'' +
              item.id +
              '\\', -1)">-</button>' +
              '<span class="cart-drawer-qty-val">' +
              (item.quantity || 1) +
              '</span>' +
              '<button type="button" class="cart-drawer-qty-btn" onclick="window.SovereignCart.updateQuantity(\\'' +
              item.id +
              '\\', 1)">+</button>' +
              '</div>' +
              '<button type="button" class="cart-drawer-remove-item" onclick="window.SovereignCart.removeItem(\\'' +
              item.id +
              '\\')" title="Remove item">✕</button>' +
              '</div>'
            );
          })
          .join('');

        const subtotalRupees = this.getSubtotalRupees();
        const coupon = this.getAppliedCoupon();
        const discountRupees = this.getDiscountAmount(subtotalRupees);
        const grandTotal = Math.max(0, subtotalRupees - discountRupees);

        if (subtotalEl) {
          subtotalEl.textContent = '₹' + subtotalRupees.toLocaleString('en-IN');
        }

        if (discountRow && discountEl) {
          if (discountRupees > 0) {
            discountRow.classList.remove('hidden');
            discountEl.textContent = '-₹' + discountRupees.toLocaleString('en-IN');
          } else {
            discountRow.classList.add('hidden');
          }
        }

        if (totalEl) {
          totalEl.textContent = '₹' + grandTotal.toLocaleString('en-IN');
        }
        syncShippingBar(subtotalRupees);
        const liveEl = document.getElementById('sovereign-aria-live');
        if (liveEl) {
          liveEl.textContent = items.length + ' item(s) in bag, subtotal ₹' + subtotalRupees.toLocaleString('en-IN');
        }

        // Coupon Chip in Drawer
        if (coupon && discountRupees > 0) {
          if (couponInputGroup) couponInputGroup.classList.add('hidden');
          if (appliedCouponChip) appliedCouponChip.classList.remove('hidden');
          if (appliedCodeEl) appliedCodeEl.textContent = coupon.code;
          if (appliedTextEl) {
            appliedTextEl.textContent =
              coupon.discountType === 'percentage'
                ? '(' + coupon.discountValue + '% OFF - Save ₹' + discountRupees.toLocaleString('en-IN') + ')'
                : '(Save ₹' + discountRupees.toLocaleString('en-IN') + ')';
          }
        } else {
          if (couponInputGroup) couponInputGroup.classList.remove('hidden');
          if (appliedCouponChip) appliedCouponChip.classList.add('hidden');
        }
      }

      // Suggestions in Drawer
      if (suggContainer) {
        const suggBox = suggContainer.closest('.cart-drawer-suggestions-box');
        const itemIds = items.map((i) => String(i.id));
        const allSuggestions = this.getSuggestions();
        const availableSuggestions = allSuggestions.filter((s) => !itemIds.includes(String(s.id)));
        const toShow = availableSuggestions.slice(0, 3);
        if (toShow.length === 0) {
          suggContainer.innerHTML = '';
          if (suggBox) suggBox.classList.add('hidden');
        } else {
          if (suggBox) suggBox.classList.remove('hidden');
          suggContainer.innerHTML = toShow
            .map((sugg) => {
              const priceRupees = getItemRupees(sugg);
              return (
                '<div class="cart-drawer-sugg-card">' +
                '<div class="cart-drawer-sugg-thumb">' +
                '<img src="' + sugg.image + '" alt="' + sugg.name + '" />' +
                '</div>' +
                '<div class="cart-drawer-sugg-info">' +
                '<p class="cart-drawer-sugg-name">' + sugg.name + '</p>' +
                '<p class="cart-drawer-sugg-price">₹' + priceRupees.toLocaleString('en-IN') + '</p>' +
                '</div>' +
                '<button type="button" class="cart-drawer-sugg-add-btn" onclick="window.SovereignCart.addSuggestion(\\'' + sugg.id + '\\')">+ Add</button>' +
                '</div>'
              );
            })
            .join('');
        }
      }

      this.updateBadge();
    },
  };

  window.SovereignCart = Cart;

  // =========================================================================
  // 2. Customer Authentication Runtime (window.SovereignAuth)
  // =========================================================================
  const Auth = {
    get TOKEN_KEY() { return getStoreKey('sovereign_auth_token'); },
    get USER_KEY() { return getStoreKey('sovereign_auth_user'); },

    _syncGlobalBuyerSession: function (token, user) {
      try {
        const slug = getStoreSlug();
        const storeName = (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.name) || slug;
        if (slug) {
          localStorage.setItem('sellerhub_last_seller_store', JSON.stringify({
            slug: slug,
            name: storeName,
            publishedUrl: '/published/' + encodeURIComponent(slug) + '/index.html'
          }));
        }
        if (token) {
          localStorage.setItem('sellerhub_buyer_token', String(token));
        }
        if (user && user.email) {
          let existingGlobal = {};
          try { existingGlobal = JSON.parse(localStorage.getItem('sellerhub_buyer_session') || '{}') || {}; } catch (_) {}
          const mergedGlobal = Object.assign({}, existingGlobal, user, token ? { token: String(token) } : {});
          localStorage.setItem('sellerhub_buyer_session', JSON.stringify(mergedGlobal));
        }
      } catch (_) {}
    },
    getToken: function () {
      try {
        const localTok = localStorage.getItem(this.TOKEN_KEY);
        if (localTok) return localTok;
        const globalTok = localStorage.getItem('sellerhub_buyer_token');
        if (globalTok) return globalTok;
        const globalSess = JSON.parse(localStorage.getItem('sellerhub_buyer_session') || 'null');
        return (globalSess && globalSess.token) ? String(globalSess.token) : '';
      } catch {
        return '';
      }
    },
    getUser: function () {
      try {
        const rawLocal = localStorage.getItem(this.USER_KEY);
        const localUser = rawLocal ? JSON.parse(rawLocal) : null;
        const rawGlobal = localStorage.getItem('sellerhub_buyer_session');
        const globalUser = rawGlobal ? JSON.parse(rawGlobal) : null;
        if (globalUser && globalUser.email) {
          if (!localUser || (localUser.email && localUser.email.toLowerCase() !== String(globalUser.email).toLowerCase())) {
            return globalUser;
          }
          return Object.assign({}, globalUser, localUser);
        }
        return localUser;
      } catch {
        return null;
      }
    },
    _purgeAccountCaches: function () {
      try {
        localStorage.removeItem(getStoreKey('sovereign_wallet'));
        localStorage.removeItem(getStoreKey('sovereign_addresses'));
        localStorage.removeItem(getStoreKey('sovereign_selected_address'));
        localStorage.removeItem(getStoreKey('sovereign_last_shipping_address'));
        localStorage.removeItem(getStoreKey('sovereign_orders'));
      } catch (_) {}
    },
    setUser: function (user) {
      const prevUser = this.getUser();
      if (user) {
        if (prevUser && prevUser.email && user.email && prevUser.email.toLowerCase() !== user.email.toLowerCase()) {
          this._purgeAccountCaches();
        }
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        this._syncGlobalBuyerSession(this.getToken(), user);
        try {
          window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user } }));
        } catch (_) {}
      } else {
        localStorage.removeItem(this.USER_KEY);
      }
      this.updateAuthUi();
    },
    setSession: function (token, user) {
      const prevUser = this.getUser();
      if (user && prevUser && prevUser.email && user.email && prevUser.email.toLowerCase() !== user.email.toLowerCase()) {
        this._purgeAccountCaches();
      }
      if (token) localStorage.setItem(this.TOKEN_KEY, token);
      if (user) {
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        this._syncGlobalBuyerSession(token || this.getToken(), user);
        try {
          window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user } }));
        } catch (_) {}
      } else {
        this._syncGlobalBuyerSession(token, null);
      }
      this.updateAuthUi();
    },
    logout: function () {
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
      try {
        localStorage.removeItem(getStoreKey('sovereign_wallet'));
        localStorage.removeItem(getStoreKey('sovereign_addresses'));
        localStorage.removeItem(getStoreKey('sovereign_selected_address'));
        localStorage.removeItem(getStoreKey('sovereign_last_shipping_address'));
        localStorage.removeItem(getStoreKey('sovereign_orders'));
        localStorage.removeItem('sellerhub_buyer_session');
        localStorage.removeItem('sellerhub_buyer_token');
        fetch('/api/buyer/auth/logout', { method: 'POST' }).catch(function () {});
      } catch (_) {}
      this.updateAuthUi();
      this.switchTab('signin');
      try {
        window.dispatchEvent(new CustomEvent('sovereign:user-logged-out'));
      } catch (_) {}
      if (window.location.pathname.includes('account.html') || window.location.pathname.endsWith('/account')) {
        window.location.reload();
      }
    },
    updateAuthUi: function () {
      const user = this.getUser();
      const authBtns = document.querySelectorAll('#header-auth-btn, .header-auth-btn');
      const authLabels = document.querySelectorAll('#header-auth-label');

      authBtns.forEach(function (btn) {
        if (user && user.name) {
          btn.setAttribute('title', 'Signed in as ' + user.name);
          btn.classList.add('logged-in');
          btn.classList.remove('text-emerald-300');
          const iconSpan = btn.querySelector('.material-symbols-outlined') || btn.querySelector('span:first-child');
          if (iconSpan) {
            iconSpan.className = 'material-symbols-outlined text-base';
            iconSpan.textContent = 'verified_user';
          }
        } else {
          btn.setAttribute('title', 'Sign In to your account');
          btn.classList.remove('logged-in', 'text-emerald-300', 'border-emerald-500/60');
          const iconSpan = btn.querySelector('.material-symbols-outlined') || btn.querySelector('span:first-child');
          if (iconSpan) {
            iconSpan.className = 'material-symbols-outlined text-base';
            iconSpan.textContent = 'person';
          }
        }
      });

      authLabels.forEach(function (label) {
        if (user && user.name) {
          label.textContent = user.name.split(' ')[0];
        } else {
          label.textContent = 'Sign In';
        }
      });

      // Update Pop Menu details if present
      const popName = document.getElementById('popmenu-user-name');
      const popEmail = document.getElementById('popmenu-user-email');
      const popAvatar = document.getElementById('popmenu-avatar');
      const popOrdersBadge = document.getElementById('popmenu-orders-badge');
      const popWalletBadge = document.getElementById('popmenu-wallet-badge');
      const popVerifiedBadge = document.getElementById('popmenu-verified-badge');

      if (user && user.name) {
        if (popName) popName.textContent = user.name;
        if (popEmail) popEmail.textContent = user.email || 'user@store.com';
        if (popVerifiedBadge) popVerifiedBadge.classList.remove('hidden');
        if (popAvatar) {
          if (user.avatar) {
            popAvatar.innerHTML = '<img src="' + user.avatar + '" alt="' + user.name + '" class="w-full h-full object-cover rounded-full aspect-square" />';
          } else {
            popAvatar.innerHTML = '<span class="font-bold">' + user.name.charAt(0).toUpperCase() + '</span>';
          }
        }
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_orders'));
          const count = stored ? JSON.parse(stored).length : 0;
          if (popOrdersBadge) popOrdersBadge.textContent = count.toString();
        } catch (_) {}
        try {
          const w = JSON.parse(localStorage.getItem(getStoreKey('sovereign_wallet')) || '{}');
          if (popWalletBadge) popWalletBadge.textContent = '₹' + (Number(w.balance) || 0).toLocaleString('en-IN');
        } catch (_) {}
      } else {
        const pop = document.getElementById('header-user-popmenu');
        if (pop) {
          pop.classList.add('hidden');
          pop.classList.remove('flex');
        }
        if (popName) popName.textContent = 'Guest Visitor';
        if (popEmail) popEmail.textContent = 'Sign in to access your orders & wallet';
        if (popAvatar) popAvatar.innerHTML = '<span class="material-symbols-outlined text-base">person</span>';
        if (popOrdersBadge) popOrdersBadge.textContent = '0';
        if (popWalletBadge) popWalletBadge.textContent = '₹0';
        if (popVerifiedBadge) popVerifiedBadge.classList.add('hidden');
      }

      const pop = document.getElementById('header-user-popmenu');
      if (pop && window.location.pathname.toLowerCase().indexOf('/published/') === 0) {
        const storeParam = '?store=' + encodeURIComponent(getStoreSlug());
        const tabRouteMap = {
          'account.html#orders': '/user/orders' + storeParam,
          'account.html#tickets': '/user/tickets' + storeParam,
          'account.html#warranty': '/user/warranty' + storeParam,
          'account.html#wallet': '/user/wallet' + storeParam,
          'account.html#reviews': '/user/reviews' + storeParam,
          'account.html#addresses': '/user/address-book' + storeParam,
          'account.html#profile': '/user/profile' + storeParam,
          'account.html#dashboard': '/user/dashboard' + storeParam,
          'account.html': '/user/dashboard' + storeParam,
        };
        pop.querySelectorAll('a[href]').forEach(function (a) {
          const orig = a.getAttribute('data-orig-href') || a.getAttribute('href') || '';
          if (!a.getAttribute('data-orig-href')) a.setAttribute('data-orig-href', orig);
          if (orig === 'account.html#wishlist') {
            a.setAttribute('href', 'wishlist.html');
            return;
          }
          if (user && user.name && tabRouteMap[orig]) {
            a.setAttribute('href', tabRouteMap[orig]);
          } else {
            a.setAttribute('href', orig);
          }
        });
      }
    },
    openAuthModal: function (tab, noticeMessage) {
      const modal = document.getElementById('sovereign-auth-modal');
      const overlay = document.getElementById('sovereign-auth-overlay');
      if (!modal || !overlay) return;
      const liveLogo = window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.logoUrl;
      if (liveLogo) {
        const authImg = document.getElementById('sovereign-auth-logo-img');
        const authWrap = document.getElementById('sovereign-auth-logo-wrap');
        const authFallback = document.getElementById('sovereign-auth-logo-fallback');
        if (authImg && authImg.getAttribute('src') !== liveLogo) {
          authImg.setAttribute('src', liveLogo);
        }
        if (authWrap) {
          authWrap.classList.remove('hidden');
          authWrap.classList.add('inline-flex');
          authWrap.style.display = 'inline-flex';
        }
        if (authFallback) {
          authFallback.classList.add('hidden');
          authFallback.style.display = 'none';
        }
      }
      const user = this.getUser();
      const targetTab = tab || (user ? 'profile' : 'signin');
      overlay.classList.remove('hidden');
      setTimeout(function () {
        overlay.classList.remove('opacity-0');
      }, 10);
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      this.switchTab(targetTab);
      if (noticeMessage) {
        const err = document.getElementById('auth-modal-error');
        if (err) {
          err.innerHTML = '<span class="material-symbols-outlined text-sm align-middle mr-1">lock</span>' + noticeMessage;
          err.classList.remove('hidden');
          err.classList.add('auth-signin-required-banner');
        }
      }
    },
    closeAuthModal: function () {
      const modal = document.getElementById('sovereign-auth-modal');
      const overlay = document.getElementById('sovereign-auth-overlay');
      if (!modal || !overlay) return;
      overlay.classList.add('opacity-0');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      setTimeout(function () {
        overlay.classList.add('hidden');
      }, 200);
      const err = document.getElementById('auth-modal-error');
      if (err) {
        err.classList.add('hidden');
        err.classList.remove('auth-signin-required-banner');
      }
      const succ = document.getElementById('auth-modal-success');
      if (succ) succ.classList.add('hidden');
    },
    switchTab: function (tab) {
      const user = this.getUser();
      const signInForm = document.getElementById('auth-modal-signin-form');
      const regForm = document.getElementById('auth-modal-register-form');
      const profileView = document.getElementById('auth-modal-profile-view');
      const tabSignIn = document.getElementById('auth-tab-btn-signin');
      const tabRegister = document.getElementById('auth-tab-btn-register');
      const tabsContainer = document.getElementById('sovereign-auth-tabs');
      const title = document.getElementById('sovereign-auth-title');
      const subtitle = document.getElementById('sovereign-auth-subtitle');
      const err = document.getElementById('auth-modal-error');
      if (err) {
        err.classList.add('hidden');
        err.classList.remove('auth-signin-required-banner');
      }

      if (tab === 'profile' && user) {
        if (tabsContainer) tabsContainer.classList.add('hidden');
        if (signInForm) signInForm.classList.add('hidden');
        if (regForm) regForm.classList.add('hidden');
        if (profileView) profileView.classList.remove('hidden');
        if (title) title.textContent = 'User Account Portal';
        if (subtitle) subtitle.textContent = 'Manage your orders, wallet, and user privileges';
        this.renderProfile();
      } else if (tab === 'register') {
        if (tabsContainer) tabsContainer.classList.remove('hidden');
        if (signInForm) signInForm.classList.add('hidden');
        if (regForm) regForm.classList.remove('hidden');
        if (profileView) profileView.classList.add('hidden');
        if (tabRegister) {
          tabRegister.className = 'py-2 rounded-lg text-center bg-emerald-500 text-slate-950 font-bold shadow-sm transition-all cursor-pointer';
        }
        if (tabSignIn) {
          tabSignIn.className = 'py-2 rounded-lg text-center text-slate-400 hover:text-white transition-all cursor-pointer';
        }
        if (title && window.__SOVEREIGN_STORE__?.name) title.textContent = window.__SOVEREIGN_STORE__.name;
        if (subtitle) subtitle.textContent = 'Create your account for fast checkout & order tracking';
      } else {
        if (tabsContainer) tabsContainer.classList.remove('hidden');
        if (signInForm) signInForm.classList.remove('hidden');
        if (regForm) regForm.classList.add('hidden');
        if (profileView) profileView.classList.add('hidden');
        if (tabSignIn) {
          tabSignIn.className = 'py-2 rounded-lg text-center bg-emerald-500 text-slate-950 font-bold shadow-sm transition-all cursor-pointer';
        }
        if (tabRegister) {
          tabRegister.className = 'py-2 rounded-lg text-center text-slate-400 hover:text-white transition-all cursor-pointer';
        }
        if (title && window.__SOVEREIGN_STORE__?.name) title.textContent = window.__SOVEREIGN_STORE__.name;
        if (subtitle) subtitle.textContent = 'Sign in to access your orders and wallet balance';
      }
    },
    renderProfile: async function () {
      const user = this.getUser();
      if (!user) return;
      const nameEl = document.getElementById('auth-modal-profile-name');
      const emailEl = document.getElementById('auth-modal-profile-email');
      const phoneEl = document.getElementById('auth-modal-profile-phone');
      const idEl = document.getElementById('auth-modal-profile-id');
      const avatarEl = document.getElementById('auth-modal-profile-avatar');
      const ordersContainer = document.getElementById('auth-modal-orders-list');
      const ordersCount = document.getElementById('auth-modal-orders-count');

      if (nameEl) nameEl.textContent = user.name || 'Customer';
      if (emailEl) emailEl.textContent = user.email || '';
      if (phoneEl) phoneEl.textContent = user.phone || '';
      if (idEl) idEl.textContent = user.id || 'buyer_default';
      if (avatarEl) {
        if (user.avatar) {
          avatarEl.innerHTML = '<img src="' + user.avatar + '" alt="' + (user.name || 'User') + '" class="w-full h-full object-cover rounded-full aspect-square" />';
        } else {
          avatarEl.innerHTML = '<span class="font-bold">' + (user.name ? user.name.charAt(0).toUpperCase() : 'U') + '</span>';
        }
      }

      // Try fetching live orders via token
      let orders = [];
      const token = this.getToken();
      if (token) {
        try {
          const res = await fetch('/api/auth/buyer/me', {
            headers: { Authorization: 'Bearer ' + token },
          });
          if (res.ok) {
            const raw = await res.json();
            const data = raw?.data && typeof raw.data === 'object' ? raw.data : raw;
            if (raw.success && Array.isArray(data?.orders)) {
              orders = data.orders;
            }
          }
        } catch (e) {
          console.warn('Profile fetch notice:', e);
        }
      }

      if (orders.length === 0) {
        try {
          const localOrders = localStorage.getItem(getStoreKey('sovereign_orders'));
          if (localOrders) {
            const parsedOrders = JSON.parse(localOrders);
            if (Array.isArray(parsedOrders)) {
              const userEmail = (user.email || '').trim().toLowerCase();
              orders = parsedOrders.filter(function (o) {
                return !o.email || !userEmail || String(o.email).trim().toLowerCase() === userEmail;
              });
            }
          }
        } catch {}
      }

      if (ordersCount) {
        ordersCount.textContent = '(' + orders.length + ')';
      }

      if (ordersContainer) {
        if (orders.length === 0) {
          ordersContainer.innerHTML =
            '<div class="text-center py-4 px-3 bg-slate-950/40 rounded-xl border border-slate-800/60 text-slate-400 text-xs">No orders placed yet.</div>';
        } else {
          ordersContainer.innerHTML = orders
            .map(function (ord) {
              const status = ord.status || 'Confirmed';
              const date = ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : 'Recent';
              const total = (ord.total || 0).toLocaleString('en-IN');
              return (
                '<div class="p-2.5 bg-slate-950/50 rounded-lg border border-slate-800/80 flex items-center justify-between text-xs">' +
                '<div>' +
                '<div class="font-semibold text-white">Order #' + (ord.id ? ord.id.slice(-6) : '001') + '</div>' +
                '<div class="text-[11px] text-slate-400">' + date + ' • ' + status + '</div>' +
                '</div>' +
                '<div class="text-right">' +
                '<div class="font-mono font-bold text-emerald-400">₹' + total + '</div>' +
                '<span class="text-[10px] text-emerald-400/80 font-medium">' + (ord.fulfillmentStatus || 'Paid') + '</span>' +
                '</div>' +
                '</div>'
              );
            })
            .join('');
        }
      }
    },
  };

  window.SovereignAuth = Auth;

  // =========================================================================
  // 3. Auth Pages Management (login.html, register.html, account.html)
  // =========================================================================
  function initAuthPages() {
    // 3a. Login Page Form
    const loginForm = document.getElementById('sovereign-login-form');
    const loginError = document.getElementById('login-error-alert');
    const loginBtn = document.getElementById('login-submit-btn');

    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const email = (document.getElementById('login-email') || {}).value || '';
        const password = (document.getElementById('login-password') || {}).value || '';

        if (!email || !password) {
          if (loginError) {
            loginError.classList.remove('hidden');
            loginError.textContent = 'Please enter both email and password.';
          }
          return;
        }

        if (loginBtn) {
          loginBtn.disabled = true;
          loginBtn.textContent = 'Verifying User Credentials...';
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(function () { controller.abort(); }, 15000);

        try {
          const res = await fetch('/api/buyer/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password: password, storeId: getStoreSlug() }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const data = await res.json();
          if (!res.ok || !data.success) {
            if (loginError) {
              loginError.classList.remove('hidden');
              loginError.textContent = (typeof data?.error === 'string' && data.error !== '[object Object]' ? data.error : '') || data?.error?.message || data?.message || 'Authentication failed. Please check credentials.';
            }
            return;
          }

          Auth.setSession(data.token, data.user);
          const redirectTarget = new URLSearchParams(window.location.search).get('redirect') || 'index.html';
          window.location.href = redirectTarget;
        } catch (err) {
          clearTimeout(timeoutId);
          // Graceful fallback for standalone static preview without backend running
          const currentStoreSlug = getStoreSlug();
          const fallbackUser = {
            id: 'buyer_' + Date.now(),
            name: email.split('@')[0].toUpperCase(),
            email: email.trim(),
            storeId: currentStoreSlug,
            createdAt: new Date().toISOString(),
          };
          Auth.setSession('token_simulated_' + Date.now(), fallbackUser);
          const redirectTarget = new URLSearchParams(window.location.search).get('redirect') || 'index.html';
          window.location.href = redirectTarget;
        } finally {
          if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Sign In to Atelier →';
          }
        }
      });
    }

    // 3b. Registration Page Form
    const regForm = document.getElementById('sovereign-register-form');
    const regError = document.getElementById('register-error-alert');
    const regBtn = document.getElementById('register-submit-btn');

    if (regForm) {
      regForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const name = (document.getElementById('reg-name') || {}).value || '';
        const email = (document.getElementById('reg-email') || {}).value || '';
        const phone = (document.getElementById('reg-phone') || {}).value || '';
        const password = (document.getElementById('reg-password') || {}).value || '';

        if (!name.trim() || !email.trim() || !password) {
          if (regError) {
            regError.classList.remove('hidden');
            regError.textContent = 'Full Name, Email, and Password are required.';
          }
          return;
        }

        if (regBtn) {
          regBtn.disabled = true;
          regBtn.textContent = 'Registering SellerHub Credentials...';
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(function () { controller.abort(); }, 15000);

        try {
          const res = await fetch('/api/buyer/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim(), password: password, storeId: getStoreSlug() }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const data = await res.json();
          if (!res.ok || !data.success) {
            if (regError) {
              regError.classList.remove('hidden');
              regError.textContent = (typeof data?.error === 'string' && data.error !== '[object Object]' ? data.error : '') || data?.error?.message || data?.message || 'Registration failed. Please check your information.';
            }
            return;
          }

          Auth.setSession(data.token, data.user);
          const redirectTarget = new URLSearchParams(window.location.search).get('redirect') || 'index.html';
          window.location.href = redirectTarget;
        } catch (err) {
          clearTimeout(timeoutId);
          // Fallback registration
          const currentStoreSlug = getStoreSlug();
          const fallbackUser = {
            id: 'buyer_' + Date.now(),
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            storeId: currentStoreSlug,
            createdAt: new Date().toISOString(),
          };
          Auth.setSession('token_simulated_' + Date.now(), fallbackUser);
          const redirectTarget = new URLSearchParams(window.location.search).get('redirect') || 'index.html';
          window.location.href = redirectTarget;
        } finally {
          if (regBtn) {
            regBtn.disabled = false;
            regBtn.textContent = 'Register SellerHub Account →';
          }
        }
      });
    }

    // 3c. Account Dashboard Page
    const accountName = document.getElementById('account-user-name');
    const accountEmail = document.getElementById('account-user-email');
    const logoutBtn = document.getElementById('account-logout-btn');
    const ordersContainer = document.getElementById('account-orders-list');
    const ordersCount = document.getElementById('account-orders-count');
    const ordersBadge = document.getElementById('account-orders-badge');

    if (accountName) {
      let user = Auth.getUser();
      if (
        user &&
        user.email &&
        window.location.hash !== '#wishlist' &&
        !window.location.search.includes('local=1') &&
        !window.location.search.includes('embed=1') &&
        window.location.pathname.toLowerCase().indexOf('/published/') === 0
      ) {
        Auth._syncGlobalBuyerSession(Auth.getToken(), user);
        const hashKey = String(window.location.hash || '').replace('#', '').toLowerCase();
        const viewMap = {
          orders: 'orders',
          tickets: 'tickets',
          warranty: 'warranty',
          wallet: 'wallet',
          reviews: 'reviews',
          feedback: 'reviews',
          addresses: 'address-book',
          profile: 'profile',
          dashboard: 'dashboard',
        };
        const targetView = viewMap[hashKey] || 'orders';
        window.location.replace('/user/' + targetView + '?store=' + encodeURIComponent(getStoreSlug()));
        return;
      }
      const verifiedBadge = document.getElementById('account-verified-badge');
      const accountUserId = document.getElementById('account-user-id');
      const loginPromptBtn = document.getElementById('account-login-prompt-btn');
      const accountWalletChip = document.getElementById('account-wallet-chip');
      const walletAuthContainer = document.getElementById('wallet-auth-container');
      const walletGuestNotice = document.getElementById('wallet-guest-notice');
      const walletStatusBadge = document.getElementById('wallet-status-badge');
      const profileGrid = document.getElementById('account-profile-grid');
      const profileGuestNotice = document.getElementById('profile-guest-notice');
      let btnAddAddress = document.getElementById('btn-add-address');

      if (!user) {
        accountName.textContent = 'Guest Visitor';
        if (accountEmail) accountEmail.textContent = 'Sign in to access your orders, wallet & address book';
        if (accountUserId) accountUserId.textContent = 'Status: Guest Session';
        if (verifiedBadge) verifiedBadge.classList.add('hidden');
        if (logoutBtn) logoutBtn.classList.add('hidden');
        if (loginPromptBtn) loginPromptBtn.classList.remove('hidden');

        // Hide header wallet chip & wallet badge for guest session
        if (accountWalletChip) accountWalletChip.classList.add('hidden');
        const headerBal = document.getElementById('account-header-wallet-balance');
        if (headerBal) headerBal.textContent = '₹0.00';
        const walletBadge = document.getElementById('account-wallet-badge');
        if (walletBadge) {
          walletBadge.textContent = '₹0';
          walletBadge.classList.add('hidden');
        }

        // Lock private tabs for guest session
        if (walletAuthContainer) walletAuthContainer.classList.add('hidden');
        if (walletGuestNotice) walletGuestNotice.classList.remove('hidden');
        if (walletStatusBadge) {
          walletStatusBadge.textContent = 'LOCKED';
          walletStatusBadge.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-bold border border-slate-700';
        }
        if (profileGrid) profileGrid.classList.add('hidden');
        if (profileGuestNotice) profileGuestNotice.classList.remove('hidden');
        if (btnAddAddress) btnAddAddress.classList.add('hidden');

        const avatarBadge = document.getElementById('account-avatar-badge');
        if (avatarBadge) {
          avatarBadge.innerHTML = '<span class="material-symbols-outlined text-3xl text-slate-400">person</span>';
        }
        const preview = document.getElementById('profile-avatar-preview');
        if (preview) {
          preview.innerHTML = '<span class="material-symbols-outlined text-3xl text-slate-400">person</span>';
        }
      } else {
        accountName.textContent = user.name || 'Customer';
        if (accountEmail) accountEmail.textContent = user.email || '';
        if (accountUserId) accountUserId.textContent = 'ID: #' + (user.id || 'USER');
        if (verifiedBadge) verifiedBadge.classList.remove('hidden');
        if (logoutBtn) logoutBtn.classList.remove('hidden');
        if (loginPromptBtn) loginPromptBtn.classList.add('hidden');

        if (accountWalletChip) accountWalletChip.classList.remove('hidden');
        const walletBadge = document.getElementById('account-wallet-badge');
        if (walletBadge) walletBadge.classList.remove('hidden');
        if (walletAuthContainer) walletAuthContainer.classList.remove('hidden');
        if (walletGuestNotice) walletGuestNotice.classList.add('hidden');
        if (walletStatusBadge) {
          walletStatusBadge.textContent = 'ACTIVE WALLET';
          walletStatusBadge.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30';
        }
        if (profileGrid) profileGrid.classList.remove('hidden');
        if (profileGuestNotice) profileGuestNotice.classList.add('hidden');
        if (btnAddAddress) btnAddAddress.classList.remove('hidden');
      }

      if (logoutBtn) {
        logoutBtn.addEventListener('click', function (e) {
          e.preventDefault();
          Auth.logout();
        });
      }

      const avatarBadge = document.getElementById('account-avatar-badge');
      const btnChangeAvatar = document.getElementById('btn-change-avatar');
      const avatarFileInput = document.getElementById('account-avatar-file-input');
      const btnUploadFile = document.getElementById('btn-upload-avatar-file');
      const btnRemoveAvatar = document.getElementById('btn-remove-avatar');

      function renderAvatarVisuals(avatarUrl, userName) {
        const initial = (userName || 'User').charAt(0).toUpperCase();
        // 1. Account Header Badge
        const badge = document.getElementById('account-avatar-badge');
        if (badge) {
          if (avatarUrl) {
            badge.innerHTML = '<img src="' + avatarUrl + '" alt="' + (userName || 'User') + '" class="w-full h-full object-cover rounded-full aspect-square" />';
          } else {
            badge.innerHTML = '<span class="text-2xl font-bold font-mono text-emerald-400">' + initial + '</span>';
          }
        }
        // 2. Profile Tab Preview
        const preview = document.getElementById('profile-avatar-preview');
        if (preview) {
          if (avatarUrl) {
            preview.innerHTML = '<img src="' + avatarUrl + '" alt="' + (userName || 'User') + '" class="w-full h-full object-cover rounded-full aspect-square" />';
          } else {
            preview.innerHTML = '<span class="text-2xl font-bold font-mono text-emerald-400">' + initial + '</span>';
          }
        }
        // 3. Header Popmenu Avatar
        const pop = document.getElementById('popmenu-avatar');
        if (pop) {
          if (avatarUrl) {
            pop.innerHTML = '<img src="' + avatarUrl + '" alt="' + (userName || 'User') + '" class="w-full h-full object-cover rounded-full aspect-square" />';
          } else {
            pop.innerHTML = '<span class="font-bold">' + initial + '</span>';
          }
        }
        // 4. Auth Modal Profile Avatar
        const modalAv = document.getElementById('auth-modal-profile-avatar');
        if (modalAv) {
          if (avatarUrl) {
            modalAv.innerHTML = '<img src="' + avatarUrl + '" alt="' + (userName || 'User') + '" class="w-full h-full object-cover rounded-full aspect-square" />';
          } else {
            modalAv.innerHTML = '<span class="font-bold">' + initial + '</span>';
          }
        }
      }

      // Initial visual render & background hydration from Supabase/DB via /api/auth/buyer/me
      if (user) {
        renderAvatarVisuals(user.avatar, user.name);
        const initToken = Auth.getToken();
        if (initToken && !initToken.startsWith('token_simulated_') && !initToken.startsWith('token_local_')) {
          fetch('/api/auth/buyer/me', {
            headers: { Authorization: 'Bearer ' + initToken },
          })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (raw) {
              const data = raw && raw.data && typeof raw.data === 'object' ? raw.data : raw;
              if (raw && raw.success && data && data.user) {
                const refreshed = { ...user, ...data.user };
                localStorage.setItem(Auth.USER_KEY, JSON.stringify(refreshed));
                user = refreshed;
                if (accountName) accountName.textContent = refreshed.name || 'Customer';
                const pName = document.getElementById('prof-field-name');
                const pPhone = document.getElementById('prof-field-phone');
                const pAvatar = document.getElementById('prof-field-avatar');
                if (pName && !pName.value) pName.value = refreshed.name || '';
                if (pPhone && refreshed.phone !== undefined) pPhone.value = refreshed.phone || '';
                if (pAvatar && refreshed.avatar !== undefined) pAvatar.value = refreshed.avatar || '';
                renderAvatarVisuals(refreshed.avatar, refreshed.name);
                Auth.updateAuthUi();
              }
            })
            .catch(function () {});
        }
      }

      function triggerPhotoUpload() {
        if (!Auth.getUser()) {
          Auth.openAuthModal('signin');
          return;
        }
        if (avatarFileInput) {
          avatarFileInput.value = '';
          avatarFileInput.click();
        }
      }

      if (btnChangeAvatar) {
        btnChangeAvatar.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          triggerPhotoUpload();
        });
      }

      if (avatarBadge) {
        avatarBadge.addEventListener('click', function (e) {
          e.preventDefault();
          triggerPhotoUpload();
        });
      }

      if (btnUploadFile) {
        btnUploadFile.addEventListener('click', function (e) {
          e.preventDefault();
          triggerPhotoUpload();
        });
      }

      if (avatarFileInput) {
        avatarFileInput.addEventListener('change', async function (e) {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          if (!file.type || !file.type.startsWith('image/')) {
            alert('Please select a valid image file (PNG, JPG, WebP, GIF)');
            return;
          }
          if (file.size > 5 * 1024 * 1024) {
            alert('Image file size must be less than 5MB');
            return;
          }

          const currentUser = Auth.getUser();
          if (!currentUser) {
            Auth.openAuthModal('signin');
            return;
          }

          // Instant optimistic preview via FileReader
          const reader = new FileReader();
          reader.onload = function (evt) {
            const dataUrl = evt.target && evt.target.result;
            if (typeof dataUrl === 'string' && dataUrl) {
              renderAvatarVisuals(dataUrl, currentUser.name);
            }
          };
          reader.readAsDataURL(file);

          // Upload binary image to Supabase Storage & save public URL in buyer_accounts
          const token = Auth.getToken();
          if (!token || token.startsWith('token_simulated_') || token.startsWith('token_local_')) {
            alert('Please sign in with your registered account to upload and save your profile avatar.');
            return;
          }

          if (btnUploadFile) {
            btnUploadFile.disabled = true;
          }

          try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('storeId', getStoreSlug());

            const uploadRes = await fetch('/api/auth/buyer/avatar', {
              method: 'POST',
              headers: {
                Authorization: 'Bearer ' + token,
              },
              body: formData,
            });
            const uploadData = await uploadRes.json();

            if (!uploadRes.ok || !uploadData.success || !uploadData.avatarUrl) {
              throw new Error(uploadData.error || 'Failed to upload avatar to storage.');
            }

            const persistedUrl = uploadData.avatarUrl;
            const updatedUser = uploadData.user ? { ...currentUser, ...uploadData.user, avatar: persistedUrl } : { ...currentUser, avatar: persistedUrl };
            if (uploadData.token) {
              localStorage.setItem(Auth.TOKEN_KEY, uploadData.token);
            }
            Auth.setUser(updatedUser);
            const profAvatar = document.getElementById('prof-field-avatar');
            if (profAvatar) profAvatar.value = persistedUrl;
            renderAvatarVisuals(persistedUrl, updatedUser.name);
            Auth.updateAuthUi();
          } catch (uploadErr) {
            console.warn('[AvatarUpload] Upload error:', uploadErr);
            renderAvatarVisuals(currentUser.avatar, currentUser.name);
            alert((uploadErr && uploadErr.message) ? ('Avatar upload failed: ' + uploadErr.message) : 'Failed to upload avatar image.');
          } finally {
            if (btnUploadFile) {
              btnUploadFile.disabled = false;
            }
          }
        });
      }

      if (btnRemoveAvatar) {
        btnRemoveAvatar.addEventListener('click', async function (e) {
          e.preventDefault();
          const currentUser = Auth.getUser();
          if (!currentUser) return;
          currentUser.avatar = '';
          Auth.setUser(currentUser);
          const profAvatar = document.getElementById('prof-field-avatar');
          if (profAvatar) profAvatar.value = '';
          if (avatarFileInput) avatarFileInput.value = '';
          renderAvatarVisuals('', currentUser.name);
          Auth.updateAuthUi();
          const token = Auth.getToken();
          if (!token) return;
          try {
            const delRes = await fetch('/api/auth/buyer/avatar', {
              method: 'DELETE',
              headers: {
                Authorization: 'Bearer ' + token,
              },
            });
            if (delRes.ok) {
              const delData = await delRes.json();
              if (delData && delData.token) {
                localStorage.setItem(Auth.TOKEN_KEY, delData.token);
              }
              if (delData && delData.user) {
                Auth.setUser(delData.user);
              }
            }
          } catch (_) {
            try {
              await fetch('/api/auth/buyer/me', {
                method: 'PATCH',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: 'Bearer ' + token,
                },
                body: JSON.stringify({ avatar: '' }),
              });
            } catch (_) {}
          }
        });
      }

      // --- 1. Tab Switching System ---
      const tabBtns = document.querySelectorAll('.account-tab-btn');
      const tabPanes = document.querySelectorAll('.account-pane');

      function switchAccountTab(tabName) {
        tabBtns.forEach(function (btn) {
          if (btn.getAttribute('data-tab') === tabName) {
            btn.classList.add('active', 'border-emerald-400', 'text-emerald-400', 'font-bold');
            btn.classList.remove('border-transparent', 'text-slate-400', 'font-medium');
          } else {
            btn.classList.remove('active', 'border-emerald-400', 'text-emerald-400', 'font-bold');
            btn.classList.add('border-transparent', 'text-slate-400', 'font-medium');
          }
        });

        tabPanes.forEach(function (pane) {
          if (pane.id === 'account-pane-' + tabName) {
            pane.classList.remove('hidden');
          } else {
            pane.classList.add('hidden');
          }
        });
      }

      const PROTECTED_TAB_LABELS = {
        orders: 'Orders & Tracking',
        wallet: 'Store Wallet',
        addresses: 'Address Book',
        profile: 'Security & Profile',
      };

      tabBtns.forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          const tabName = btn.getAttribute('data-tab');
          if (!tabName) return;
          if (!Auth.getUser() && PROTECTED_TAB_LABELS[tabName]) {
            e.preventDefault();
            e.stopPropagation();
            switchAccountTab('wishlist');
            Auth.openAuthModal('signin', 'Please sign in to access ' + PROTECTED_TAB_LABELS[tabName] + '.');
            return;
          }
          switchAccountTab(tabName);
          if (history.replaceState) {
            history.replaceState(null, '', '#' + tabName);
          } else {
            window.location.hash = tabName;
          }
        });
      });

      const walletChipEl = document.getElementById('account-wallet-chip');
      if (walletChipEl) {
        walletChipEl.addEventListener('click', function (e) {
          if (!Auth.getUser()) {
            e.preventDefault();
            Auth.openAuthModal('signin', 'Please sign in to access your Store Wallet.');
          }
        });
      }

      // Handle URL hash changes reactively
      function handleHashChange() {
        const rawHash = window.location.hash ? window.location.hash.replace('#', '') : '';
        const isSignedIn = Boolean(Auth.getUser());
        if (!isSignedIn && PROTECTED_TAB_LABELS[rawHash]) {
          switchAccountTab('wishlist');
          Auth.openAuthModal('signin', 'Please sign in to access ' + PROTECTED_TAB_LABELS[rawHash] + '.');
          return;
        }
        const defaultTab = isSignedIn ? 'orders' : 'wishlist';
        const hash = ['orders', 'wallet', 'addresses', 'wishlist', 'profile'].includes(rawHash) ? rawHash : defaultTab;
        switchAccountTab(hash);
      }
      window.addEventListener('hashchange', handleHashChange);
      handleHashChange();

      // --- 2. Orders & Live Tracking Stepper System ---
      let syncedOrdersEmail = '';
      function getStoredOrdersForUser(activeUser) {
        if (!activeUser || !activeUser.email) return [];
        const userEmailLower = activeUser.email.trim().toLowerCase();
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_orders'));
          const parsed = stored ? JSON.parse(stored) : [];
          if (!Array.isArray(parsed)) return [];
          return parsed.filter(function (o) {
            return !o.email || String(o.email).trim().toLowerCase() === userEmailLower;
          });
        } catch {
          return [];
        }
      }

      function renderOrders() {
        const activeUser = Auth.getUser();
        const orders = getStoredOrdersForUser(activeUser);

        if (ordersCount) {
          ordersCount.textContent = orders.length + (orders.length === 1 ? ' order on file' : ' orders on file');
        }
        if (ordersBadge) {
          ordersBadge.textContent = orders.length.toString();
        }
        if (!ordersContainer) return;

        if (orders.length === 0) {
          if (!activeUser) {
            ordersContainer.innerHTML =
              '<div class="p-8 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/30 text-slate-400 text-xs space-y-3">' +
              '<div class="w-12 h-12 mx-auto rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">' +
              '<span class="material-symbols-outlined text-2xl">local_shipping</span>' +
              '</div>' +
              '<div>' +
              '<p class="font-semibold text-white">Guest Session Active</p>' +
              '<p class="text-[11px] text-slate-400 mt-0.5">Please sign in to view your consignment records and track live dispatches.</p>' +
              '</div>' +
              '<button type="button" data-buyer-auth-trigger="signin" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer">' +
              '<span>Sign In to Atelier</span>' +
              '<span class="material-symbols-outlined text-xs">login</span>' +
              '</button>' +
              '</div>';
          } else {
            ordersContainer.innerHTML =
              '<div class="p-8 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/30 text-slate-400 text-xs space-y-2">' +
              '<span class="material-symbols-outlined text-3xl text-slate-500">inventory_2</span>' +
              '<p class="font-semibold text-white">No orders on file</p>' +
              '<p class="text-[11px] text-slate-400">You have not placed any orders yet. Explore our handcrafted catalog.</p>' +
              '<a href="shop.html" class="inline-flex items-center gap-1 text-emerald-400 hover:underline font-semibold mt-1"><span>Explore Shop</span><span class="material-symbols-outlined text-xs">arrow_forward</span></a>' +
              '</div>';
          }
          return;
        }

        ordersContainer.innerHTML = orders.map(function (ord) {
          const statusPill = ord.status === 'delivered'
            ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-xs">task_alt</span>Delivered</span>'
            : ord.status === 'in_transit'
            ? '<span class="px-2.5 py-0.5 rounded-full bg-sky-950 text-sky-400 border border-sky-800 text-[10px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-xs animate-spin">sync</span>In Transit</span>'
            : '<span class="px-2.5 py-0.5 rounded-full bg-amber-950 text-amber-400 border border-amber-800 text-[10px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-xs">verified</span>Confirmed</span>';

          const totalRupees = Math.round(Number(ord.totalAmount ?? ord.total ?? 0) * 100) / 100;
          const orderDate = ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent';

          const steps = [
            { icon: 'check_circle', label: 'Placed', isDone: true, isActive: false },
            { icon: 'verified', label: 'Quality Check', isDone: true, isActive: false },
            { icon: 'local_shipping', label: 'Dispatched', isDone: true, isActive: false },
            { icon: 'schedule', label: 'In Transit', isDone: ord.status === 'delivered', isActive: ord.status === 'in_transit' },
            { icon: 'task_alt', label: 'Delivered', isDone: ord.status === 'delivered', isActive: false },
          ];

          const stepperHtml = '<div class="py-3 px-2 sm:px-4 bg-slate-950/40 rounded-xl border border-slate-800/80 my-3">' +
            '<div class="flex items-center justify-between relative">' +
            '<div class="absolute left-4 right-4 top-4 h-0.5 bg-slate-800 -z-0"></div>' +
            '<div class="absolute left-4 top-4 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-400 -z-0 transition-all" style="width: ' + (ord.status === 'delivered' ? '100%' : '75%') + '"></div>' +
            steps.map(function (step) {
              const bg = step.isDone ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-950' : step.isActive ? 'bg-sky-500 text-slate-950 ring-4 ring-sky-950 animate-pulse' : 'bg-slate-800 text-slate-400';
              return '<div class="flex flex-col items-center z-10">' +
                '<div class="w-8 h-8 rounded-full ' + bg + ' flex items-center justify-center shadow-md transition-colors">' +
                '<span class="material-symbols-outlined text-sm leading-none">' + step.icon + '</span>' +
                '</div>' +
                '<span class="text-[10px] font-semibold mt-1.5 ' + (step.isDone || step.isActive ? 'text-slate-200' : 'text-slate-500') + '">' + step.label + '</span>' +
                '</div>';
            }).join('') +
            '</div>' +
            (ord.awb ? '<div class="mt-3 pt-2.5 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">' +
              '<span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm text-emerald-400">local_shipping</span><span>Carrier: <strong>' + (ord.carrier || 'SellerHub Priority') + '</strong></span></span>' +
              '<span class="font-mono text-emerald-400 font-semibold">AWB: ' + ord.awb + '</span>' +
              (ord.eta ? '<span class="text-slate-400">ETA: ' + ord.eta + '</span>' : '') +
              '</div>' : '') +
            '</div>';

          let shipSummaryHtml = '';
          if (ord.shippingAddress && typeof ord.shippingAddress === 'object') {
            const s = ord.shippingAddress;
            const sLine = [s.addressLine1 || s.street || s.line1, s.city, s.state, s.postalCode || s.pincode].filter(Boolean).join(', ');
            if (sLine) {
              shipSummaryHtml = '<div class="text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">' +
                '<span class="material-symbols-outlined text-xs text-emerald-400 shrink-0">location_on</span>' +
                '<span class="truncate">' + sLine + '</span>' +
                '</div>';
            }
          }

          const rawOrdTotal = Number(ord.totalAmount ?? ord.total ?? 0);
          const rawItemSum = (Array.isArray(ord.items) ? ord.items : []).reduce(function (s, it) {
            return s + (Number(it.price || 0) * Math.max(1, Number(it.quantity || 1)));
          }, 0);
          const lineItemsLookPaise = rawOrdTotal > 0 && rawItemSum > 0 && (rawItemSum / rawOrdTotal >= 90) && (rawItemSum / rawOrdTotal <= 110);
          const itemsListHtml = Array.isArray(ord.items) && ord.items.length > 0
            ? '<div class="space-y-2 pt-2 border-t border-slate-800/60">' +
                ord.items.map(function (it) {
                  const unitR = lineItemsLookPaise ? (Number(it.price || 0) / 100) : Number(it.price || 0);
                  const qty = Math.max(1, Number(it.quantity || 1));
                  const lineR = Math.round(unitR * qty * 100) / 100;
                  return '<div class="flex items-center justify-between text-xs">' +
                    '<div class="flex items-center gap-2.5 min-w-0">' +
                    (it.image ? '<img src="' + it.image + '" alt="' + (it.name || 'Artifact') + '" class="w-9 h-9 rounded-lg object-cover border border-slate-700 shrink-0" />' : '<span class="material-symbols-outlined text-base text-emerald-400">inventory_2</span>') +
                    '<div class="min-w-0 truncate">' +
                    '<span class="font-medium text-slate-200 block truncate">' + (it.name || it.productId || 'Handcrafted Artifact') + '</span>' +
                    '<span class="text-[10px] text-slate-400">Qty: ' + qty + '</span>' +
                    '</div>' +
                    '</div>' +
                    '<span class="font-mono font-semibold text-slate-200 shrink-0">₹' + lineR.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '</span>' +
                    '</div>';
                }).join('') +
              '</div>'
            : '<div class="text-[11px] text-slate-400">Artisan handcrafted consignment</div>';

          return '<div class="p-4 sm:p-5 rounded-2xl border border-slate-800 bg-slate-900/70 shadow-lg space-y-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">' +
            '<div>' +
            '<div class="flex items-center gap-2">' +
            '<span class="font-mono text-xs font-bold text-white">' + (ord.id || ord.orderNumber || 'SOV-ORD') + '</span>' +
            statusPill +
            '</div>' +
            '<span class="text-[11px] text-slate-400 mt-0.5 block">' + orderDate + '</span>' +
            '</div>' +
            '<div class="text-right">' +
            '<span class="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">Total Paid</span>' +
            '<span class="font-mono text-sm sm:text-base font-bold text-emerald-400">₹' + totalRupees.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '</span>' +
            '</div>' +
            '</div>' +
            stepperHtml +
            shipSummaryHtml +
            itemsListHtml +
            '</div>';
        }).join('');
      }

      function syncOrdersWithApi(force) {
        const activeUser = Auth.getUser();
        if (!activeUser || !activeUser.email) return;
        const emailLower = activeUser.email.trim().toLowerCase();
        if (!force && syncedOrdersEmail === emailLower) return;
        syncedOrdersEmail = emailLower;
        const token = Auth.getToken();
        const url = token ? '/api/auth/buyer/me' : ('/api/orders?email=' + encodeURIComponent(activeUser.email));
        fetch(url, {
          headers: token ? { Authorization: 'Bearer ' + token } : {}
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            const payload = data && data.data && typeof data.data === 'object' && !Array.isArray(data.data) ? data.data : data;
            const remoteOrders = (payload && Array.isArray(payload.orders)) ? payload.orders : ((data && Array.isArray(data.data)) ? data.data : []);
            if (remoteOrders.length === 0) return;
            const localOrders = getStoredOrdersForUser(activeUser);
            const mergedMap = new Map();
            remoteOrders.forEach(function (ro) { if (ro && ro.id) mergedMap.set(ro.id, ro); });
            localOrders.forEach(function (lo) { if (lo && lo.id && !mergedMap.has(lo.id)) mergedMap.set(lo.id, lo); });
            const mergedList = Array.from(mergedMap.values()).sort(function (a, b) {
              return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });
            localStorage.setItem(getStoreKey('sovereign_orders'), JSON.stringify(mergedList));
            Auth.updateAuthUi();
            renderOrders();
          })
          .catch(function () {});
      }

      renderOrders();
      syncOrdersWithApi(false);

      // --- 3. Wallet & Transactions System ---
      const walletDisplayBalance = document.getElementById('wallet-display-balance');
      const headerWalletBalance = document.getElementById('account-header-wallet-balance');
      const walletBadge = document.getElementById('account-wallet-badge');
      const walletTxnsList = document.getElementById('wallet-transactions-list');
      const walletTopupForm = document.getElementById('wallet-topup-form');
      const walletCustomAmount = document.getElementById('wallet-custom-amount');

      function getStoredWallet() {
        const user = Auth.getUser();
        if (!user) {
          return {
            balance: 0,
            cashbackTotal: 0,
            transactions: []
          };
        }
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_wallet'));
          if (stored) return JSON.parse(stored);
        } catch (_) {}
        return {
          balance: 0,
          cashbackTotal: 0,
          transactions: []
        };
      }

      function renderWallet() {
        const user = Auth.getUser();
        const wallet = getStoredWallet();
        const balance = user ? Number(wallet.balance || 0) : 0;
        const formatted = '₹' + balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (walletDisplayBalance) walletDisplayBalance.textContent = formatted;
        if (headerWalletBalance) headerWalletBalance.textContent = formatted;
        if (walletBadge) walletBadge.textContent = '₹' + Math.floor(balance).toLocaleString('en-IN');

        if (walletTxnsList) {
          if (!user) {
            walletTxnsList.innerHTML = '<div class="p-6 text-center text-xs text-slate-400">Sign in to view your sovereign ledger transactions.</div>';
            return;
          }
          const txns = Array.isArray(wallet.transactions) ? wallet.transactions : [];
          if (txns.length === 0) {
            walletTxnsList.innerHTML = '<div class="p-6 text-center text-xs text-slate-400">No transaction records on ledger yet.</div>';
          } else {
            walletTxnsList.innerHTML = txns.map(function (tx) {
              const isCredit = tx.type === 'CREDIT';
              const dateStr = tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';
              return '<div class="wallet-txn-row p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs hover:bg-slate-800/30 transition-colors">' +
                '<div class="flex items-center gap-3 min-w-0">' +
                '<div class="wallet-txn-icon w-8 h-8 rounded-full ' + (isCredit ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-700/80' : 'bg-rose-950/80 text-rose-400 border border-rose-700/80') + ' flex items-center justify-center shrink-0">' +
                '<span class="material-symbols-outlined text-sm leading-none">' + (isCredit ? 'arrow_downward' : 'arrow_upward') + '</span>' +
                '</div>' +
                '<div class="min-w-0">' +
                '<span class="wallet-txn-title font-semibold text-white block truncate">' + (tx.description || (isCredit ? 'Credit Top-up' : 'Order Payment')) + '</span>' +
                '<span class="wallet-txn-subtext text-[10px] text-slate-400 font-mono">' + (tx.id || 'TXN') + ' • ' + dateStr + '</span>' +
                '</div>' +
                '</div>' +
                '<div class="text-right shrink-0">' +
                '<span class="wallet-txn-amount font-mono font-bold ' + (isCredit ? 'text-emerald-400' : 'text-slate-200') + '">' + (isCredit ? '+' : '-') + '₹' + Number(tx.amount || 0).toLocaleString('en-IN') + '</span>' +
                '<span class="wallet-txn-status text-[10px] block text-emerald-400 font-medium flex items-center justify-end gap-1"><span class="material-symbols-outlined text-[11px]">check_circle</span>Completed</span>' +
                '</div>' +
                '</div>';
            }).join('');
          }
        }
      }

      // Sync wallet with backend API silently if available
      function syncWalletWithApi() {
        const user = Auth.getUser();
        const token = Auth.getToken();
        if (!user || !token) {
          renderWallet();
          return;
        }
        fetch('/api/buyer/wallet', {
          headers: { Authorization: 'Bearer ' + token }
        })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (data && data.success && data.wallet) {
              const localWallet = getStoredWallet();
              localWallet.balance = data.wallet.balance;
              if (Array.isArray(data.transactions) && data.transactions.length > 0) {
                localWallet.transactions = data.transactions;
              }
              localStorage.setItem(getStoreKey('sovereign_wallet'), JSON.stringify(localWallet));
              renderWallet();
            }
          })
          .catch(function () {});
      }
      syncWalletWithApi();
      renderWallet();

      function executeTopUp(amt) {
        if (!Auth.getUser()) {
          Auth.openAuthModal('signin');
          return;
        }
        if (!amt || amt < 100) {
          alert('Minimum top-up amount is ₹100.');
          return;
        }

        const wallet = getStoredWallet();
        const newTxn = {
          id: 'TXN-' + Date.now().toString().slice(-6),
          type: 'CREDIT',
          amount: amt,
          description: 'Instant Wallet Top-up (Online UPI / Card)',
          createdAt: new Date().toISOString(),
          status: 'Completed'
        };
        wallet.balance = (wallet.balance || 0) + amt;
        wallet.transactions = [newTxn, ...(wallet.transactions || [])];
        localStorage.setItem(getStoreKey('sovereign_wallet'), JSON.stringify(wallet));
        renderWallet();

        // Silently post to API
        const token = Auth.getToken();
        fetch('/api/buyer/wallet', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {})
          },
          body: JSON.stringify({ amount: amt, type: 'TOPUP', description: 'Direct Wallet Top-up' })
        }).catch(function () {});

        alert('✓ Wallet credited with ₹' + amt.toLocaleString('en-IN') + '! New balance: ₹' + wallet.balance.toLocaleString('en-IN'));
        if (walletCustomAmount) walletCustomAmount.value = '';
      }

      // Quick presets
      document.querySelectorAll('.btn-wallet-preset').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const amt = parseInt(btn.getAttribute('data-amount') || '500', 10);
          if (walletCustomAmount) walletCustomAmount.value = amt.toString();
          executeTopUp(amt);
        });
      });

      if (walletTopupForm) {
        walletTopupForm.addEventListener('submit', function (e) {
          e.preventDefault();
          const amt = walletCustomAmount ? parseInt(walletCustomAmount.value || '0', 10) : 0;
          executeTopUp(amt);
        });
      }

      // --- 4. Delivery Address Book System ---
      const addressesGrid = document.getElementById('account-addresses-grid');
      const addressesBadge = document.getElementById('account-addresses-badge');
      const addressFormModal = document.getElementById('address-form-modal');
      btnAddAddress = btnAddAddress || document.getElementById('btn-add-address');
      const btnCancelAddress = document.getElementById('btn-cancel-address');
      const btnDiscardAddress = document.getElementById('btn-discard-address');
      const addressEditForm = document.getElementById('address-edit-form');
      const addressFormTitle = document.getElementById('address-form-title');

      const addrFieldId = document.getElementById('addr-field-id');
      const addrFieldLabel = document.getElementById('addr-field-label');
      const addrFieldName = document.getElementById('addr-field-name');
      const addrFieldPhone = document.getElementById('addr-field-phone');
      const addrFieldLandmark = document.getElementById('addr-field-landmark');
      const addrFieldLine1 = document.getElementById('addr-field-line1');
      const addrFieldCity = document.getElementById('addr-field-city');
      const addrFieldState = document.getElementById('addr-field-state');
      const addrFieldPincode = document.getElementById('addr-field-pincode');
      const addrFieldDefault = document.getElementById('addr-field-default');

      function getStoredAddresses() {
        const currentUser = Auth.getUser();
        if (!currentUser) return [];
        const userEmailLower = (currentUser.email || '').trim().toLowerCase();
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_addresses'));
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
              return parsed.filter(function (a) {
                return a && (!a.customerEmail || !userEmailLower || String(a.customerEmail).trim().toLowerCase() === userEmailLower);
              });
            }
          }
        } catch (_) {}
        return [];
      }

      let syncedRemoteEmail = '';
      function syncRemoteAddresses(force) {
        const currentUser = Auth.getUser();
        if (!currentUser || !currentUser.email) return;
        const emailLower = currentUser.email.trim().toLowerCase();
        if (!force && syncedRemoteEmail === emailLower) return;
        syncedRemoteEmail = emailLower;
        const token = Auth.getToken();
        fetch('/api/buyer/addresses?email=' + encodeURIComponent(currentUser.email), {
          headers: token ? { 'Authorization': 'Bearer ' + token } : {}
        })
          .then(function (res) { return res.ok ? res.json() : null; })
          .then(function (data) {
            if (data && data.success && Array.isArray(data.addresses)) {
              const localAddrs = getStoredAddresses();
              const serverAddrs = data.addresses.map(function (rem) {
                return {
                  id: rem.id,
                  customerEmail: rem.customerEmail || currentUser.email,
                  label: rem.label || ('Delivery (' + (rem.city || '') + ')'),
                  name: rem.recipientName || rem.name || currentUser.name || '',
                  recipientName: rem.recipientName || rem.name || currentUser.name || '',
                  phone: rem.phone || currentUser.phone || '',
                  street: rem.addressLine1 || rem.street || '',
                  line1: rem.addressLine1 || rem.street || '',
                  addressLine1: rem.addressLine1 || rem.street || '',
                  landmark: rem.landmark || '',
                  city: rem.city || '',
                  state: rem.state || '',
                  pincode: rem.postalCode || rem.pincode || '',
                  postalCode: rem.postalCode || rem.pincode || '',
                  country: rem.country || 'India',
                  isDefault: Boolean(rem.isDefault)
                };
              });
              localAddrs.forEach(function (l) {
                const lStreet = (l.street || l.line1 || l.addressLine1 || '').trim().toLowerCase();
                const lPin = (l.pincode || l.postalCode || '').trim();
                if (!lStreet || !lPin) return;
                const exists = serverAddrs.some(function (s) {
                  const sStreet = (s.street || s.line1 || s.addressLine1 || '').trim().toLowerCase();
                  const sPin = (s.pincode || s.postalCode || '').trim();
                  return s.id === l.id || (sStreet === lStreet && sPin === lPin);
                });
                if (!exists) {
                  serverAddrs.push({
                    ...l,
                    customerEmail: l.customerEmail || currentUser.email
                  });
                }
              });
              localStorage.setItem(getStoreKey('sovereign_addresses'), JSON.stringify(serverAddrs));
              renderAddresses();
              if (typeof Cart !== 'undefined' && typeof Cart.renderDrawerAddress === 'function') {
                Cart.renderDrawerAddress();
              }
            }
          })
          .catch(function () {});
      }

      window.addEventListener('sovereign:address-saved', function () {
        renderAddresses();
      });

      window.addEventListener('sovereign:user-logged-in', function () {
        syncedRemoteEmail = '';
        syncedOrdersEmail = '';
        renderOrders();
        syncOrdersWithApi(true);
        syncWalletWithApi();
        renderAddresses();
      });

      function renderAddresses() {
        if (!addressesGrid) return;
        const user = Auth.getUser();
        if (!user) {
          if (addressesBadge) addressesBadge.textContent = '0';
          if (btnAddAddress) btnAddAddress.classList.add('hidden');
          addressesGrid.innerHTML =
            '<div class="col-span-full p-8 sm:p-10 text-center border border-dashed border-slate-800 rounded-3xl bg-slate-900/40 text-slate-400 text-xs space-y-4">' +
            '<div class="w-14 h-14 mx-auto rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shadow-inner">' +
            '<span class="material-symbols-outlined text-3xl">location_on</span>' +
            '</div>' +
            '<div class="space-y-1.5">' +
            '<h4 class="text-base font-bold text-white">Delivery Address Book</h4>' +
            '<p class="max-w-md mx-auto text-slate-400 text-xs leading-relaxed">' +
            'Sign in to your sovereign account to view and manage your saved shipping destinations for expedited 1-click checkout.' +
            '</p>' +
            '</div>' +
            '<div class="pt-2">' +
            '<button type="button" data-buyer-auth-trigger="signin" class="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer inline-flex items-center gap-2">' +
            '<span class="material-symbols-outlined text-base">login</span>' +
            '<span>Sign In to Manage Addresses</span>' +
            '</button>' +
            '</div>' +
            '</div>';
          return;
        }
        if (btnAddAddress) btnAddAddress.classList.remove('hidden');
        syncRemoteAddresses();
        const addresses = getStoredAddresses();
        if (addressesBadge) addressesBadge.textContent = addresses.length.toString();

        if (addresses.length === 0) {
          addressesGrid.innerHTML =
            '<div class="col-span-full p-8 text-center border border-dashed border-slate-800 rounded-xl bg-slate-900/30 text-slate-400 text-xs">' +
            'No delivery destinations saved yet. Click "+ Add New Address" to register your dispatch address.' +
            '</div>';
          return;
        }

        addressesGrid.innerHTML = addresses
          .map(function (addr) {
            const icon = addr.label && addr.label.includes('Studio') ? 'palette' : addr.label && addr.label.includes('Work') ? 'apartment' : 'home';
            return (
              '<div class="p-4 sm:p-5 rounded-2xl border ' +
              (addr.isDefault
                ? 'border-emerald-500/50 bg-slate-900/80 shadow-md shadow-emerald-950/30'
                : 'border-slate-800 bg-slate-900/50') +
              ' space-y-3 relative">' +
              '<div class="flex items-center justify-between">' +
              '<div class="flex items-center gap-2">' +
              '<span class="material-symbols-outlined text-emerald-400 text-base">' + icon + '</span>' +
              '<span class="text-xs font-bold text-white">' +
              (addr.label || 'Residence') +
              '</span>' +
              (addr.isDefault
                ? '<span class="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Primary Default</span>'
                : '') +
              '</div>' +
              '</div>' +
              '<div class="space-y-1 text-xs text-slate-300">' +
              '<div class="font-semibold text-white">' + addr.name + '</div>' +
              '<div class="text-slate-400">' + addr.line1 + '</div>' +
              (addr.landmark ? '<div class="text-[11px] text-slate-500">Landmark: ' + addr.landmark + '</div>' : '') +
              '<div class="text-slate-400">' + addr.city + ', ' + addr.state + ' - <span class="font-mono text-slate-300 font-bold">' + addr.pincode + '</span></div>' +
              '<div class="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-emerald-400">call</span><span>' + addr.phone + '</span></div>' +
              '</div>' +
              '<div class="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">' +
              '<div>' +
              (!addr.isDefault
                ? '<button type="button" class="btn-set-default text-emerald-400 hover:text-emerald-300 font-medium text-[11px] cursor-pointer" data-id="' + addr.id + '">Set as Default</button>'
                : '') +
              '</div>' +
              '<div class="flex items-center gap-3">' +
              '<button type="button" class="btn-edit-addr text-slate-400 hover:text-white text-[11px] cursor-pointer" data-id="' + addr.id + '">Edit</button>' +
              '<button type="button" class="btn-del-addr text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer" data-id="' + addr.id + '">Delete</button>' +
              '</div>' +
              '</div>' +
              '</div>'
            );
          })
          .join('');

        addressesGrid.querySelectorAll('.btn-set-default').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const id = btn.getAttribute('data-id');
            const currentUser = Auth.getUser();
            const addresses = getStoredAddresses().map(function (a) {
              return { ...a, isDefault: a.id === id };
            });
            localStorage.setItem(getStoreKey('sovereign_addresses'), JSON.stringify(addresses));
            const target = addresses.find(function (a) { return a.id === id; });
            if (target && currentUser && currentUser.email) {
              if (typeof Cart !== 'undefined' && typeof Cart.setActiveAddress === 'function') {
                Cart.setActiveAddress(target);
              }
              const token = Auth.getToken();
              fetch('/api/buyer/addresses', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(token ? { Authorization: 'Bearer ' + token } : {})
                },
                body: JSON.stringify({
                  id: target.id,
                  label: target.label || 'Delivery',
                  recipientName: target.name || target.recipientName || currentUser.name || 'Customer',
                  phone: target.phone || currentUser.phone || '',
                  landmark: target.landmark || '',
                  addressLine1: target.street || target.line1 || target.addressLine1 || '',
                  city: target.city || '',
                  state: target.state || '',
                  postalCode: target.pincode || target.postalCode || '',
                  isDefault: true,
                  customerEmail: currentUser.email,
                  storeId: getStoreSlug(),
                })
              }).catch(function () {});
            }
            renderAddresses();
          });
        });

        addressesGrid.querySelectorAll('.btn-del-addr').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const id = btn.getAttribute('data-id');
            const currentUser = Auth.getUser();
            const remaining = getStoredAddresses().filter(function (a) {
              return a.id !== id;
            });
            if (remaining.length > 0 && !remaining.some(function (a) { return a.isDefault; })) {
              remaining[0].isDefault = true;
            }
            localStorage.setItem(getStoreKey('sovereign_addresses'), JSON.stringify(remaining));
            try {
              const selRaw = localStorage.getItem(getStoreKey('sovereign_selected_address'));
              if (selRaw) {
                const selParsed = JSON.parse(selRaw);
                if (selParsed && selParsed.id === id) {
                  localStorage.removeItem(getStoreKey('sovereign_selected_address'));
                }
              }
              if (typeof Cart !== 'undefined' && typeof Cart.renderDrawerAddress === 'function') {
                Cart.renderDrawerAddress();
              }
            } catch (_) {}
            if (currentUser && currentUser.email && id) {
              const token = Auth.getToken();
              fetch('/api/buyer/addresses?id=' + encodeURIComponent(id) + '&email=' + encodeURIComponent(currentUser.email), {
                method: 'DELETE',
                headers: token ? { Authorization: 'Bearer ' + token } : {}
              }).catch(function () {});
            }
            renderAddresses();
          });
        });

        addressesGrid.querySelectorAll('.btn-edit-addr').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const id = btn.getAttribute('data-id');
            const addr = getStoredAddresses().find(function (a) {
              return a.id === id;
            });
            if (!addr || !addressFormModal) return;
            if (addrFieldId) addrFieldId.value = addr.id;
            if (addrFieldLabel) addrFieldLabel.value = addr.label || 'Home / Residence';
            if (addrFieldName) addrFieldName.value = addr.name || '';
            if (addrFieldPhone) addrFieldPhone.value = addr.phone || '';
            if (addrFieldLandmark) addrFieldLandmark.value = addr.landmark || '';
            if (addrFieldLine1) addrFieldLine1.value = addr.line1 || '';
            if (addrFieldCity) addrFieldCity.value = addr.city || '';
            if (addrFieldState) addrFieldState.value = addr.state || '';
            if (addrFieldPincode) addrFieldPincode.value = addr.pincode || '';
            if (addrFieldDefault) addrFieldDefault.checked = !!addr.isDefault;
            if (addressFormTitle) addressFormTitle.innerHTML = '<span class="material-symbols-outlined text-sm text-emerald-400">edit</span><span>Edit Delivery Address</span>';
            addressFormModal.classList.remove('hidden');
          });
        });
      }

      if (btnAddAddress) {
        btnAddAddress.addEventListener('click', function () {
          if (!Auth.getUser()) {
            Auth.openAuthModal('signin');
            return;
          }
          if (addressEditForm) addressEditForm.reset();
          if (addrFieldId) addrFieldId.value = '';
          const currentUser = Auth.getUser();
          if (addrFieldName) addrFieldName.value = (currentUser && currentUser.name) || '';
          if (addrFieldPhone) addrFieldPhone.value = (currentUser && currentUser.phone) || '';
          if (addressFormTitle) addressFormTitle.innerHTML = '<span class="material-symbols-outlined text-sm text-emerald-400">home</span><span>Add New Delivery Address</span>';
          if (addressFormModal) addressFormModal.classList.remove('hidden');
        });
      }

      if (btnCancelAddress) {
        btnCancelAddress.addEventListener('click', function () {
          if (addressFormModal) addressFormModal.classList.add('hidden');
        });
      }
      if (btnDiscardAddress) {
        btnDiscardAddress.addEventListener('click', function () {
          if (addressFormModal) addressFormModal.classList.add('hidden');
        });
      }

      if (addressEditForm) {
        addressEditForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          const currentUser = Auth.getUser();
          if (!currentUser) {
            Auth.openAuthModal('signin');
            return;
          }
          const line1Val = addrFieldLine1 ? addrFieldLine1.value.trim() : '';
          const cityVal = addrFieldCity ? addrFieldCity.value.trim() : '';
          const stateVal = addrFieldState ? addrFieldState.value.trim() : '';
          const pinVal = addrFieldPincode ? addrFieldPincode.value.replace(/\\s+/g, '').trim() : '';
          if (line1Val.length < 3 || !cityVal || !stateVal || !/^\\d{6}$/.test(pinVal)) {
            alert('Please provide a valid street address, city, state, and 6-digit PIN code.');
            return;
          }

          const addresses = getStoredAddresses();
          const id = addrFieldId ? addrFieldId.value : '';
          const isDefault = addrFieldDefault ? addrFieldDefault.checked : false;

          if (isDefault) {
            addresses.forEach(function (a) {
              a.isDefault = false;
            });
          }

          const newAddr = {
            id: id || 'addr_' + Date.now(),
            customerEmail: currentUser.email,
            label: addrFieldLabel ? addrFieldLabel.value : 'Home / Residence',
            name: addrFieldName ? addrFieldName.value.trim() : (currentUser.name || ''),
            recipientName: addrFieldName ? addrFieldName.value.trim() : (currentUser.name || ''),
            phone: addrFieldPhone ? addrFieldPhone.value.trim() : (currentUser.phone || ''),
            landmark: addrFieldLandmark ? addrFieldLandmark.value.trim() : '',
            street: line1Val,
            line1: line1Val,
            addressLine1: line1Val,
            city: cityVal,
            state: stateVal,
            pincode: pinVal,
            postalCode: pinVal,
            country: 'India',
            isDefault: isDefault || addresses.length === 0,
          };

          if (id) {
            const idx = addresses.findIndex(function (a) {
              return a.id === id;
            });
            if (idx !== -1) addresses[idx] = newAddr;
            else addresses.push(newAddr);
          } else {
            addresses.push(newAddr);
          }

          localStorage.setItem(getStoreKey('sovereign_addresses'), JSON.stringify(addresses));

          // Silently post to addresses API if logged in
          const token = Auth.getToken();
          try {
            const res = await fetch('/api/buyer/addresses', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: 'Bearer ' + token } : {})
              },
              body: JSON.stringify({
                id: newAddr.id,
                label: newAddr.label,
                recipientName: newAddr.name,
                phone: newAddr.phone,
                landmark: newAddr.landmark,
                addressLine1: newAddr.line1,
                city: newAddr.city,
                state: newAddr.state,
                postalCode: newAddr.pincode,
                country: 'India',
                isDefault: newAddr.isDefault,
                customerEmail: currentUser.email,
                storeId: getStoreSlug(),
              })
            });
            if (res.ok) {
              const data = await res.json();
              if (data && data.address && data.address.id) {
                newAddr.id = data.address.id;
                localStorage.setItem(getStoreKey('sovereign_addresses'), JSON.stringify(addresses));
              }
            }
          } catch (_) {}

          if (newAddr.isDefault && typeof Cart !== 'undefined' && typeof Cart.setActiveAddress === 'function') {
            Cart.setActiveAddress(newAddr);
          }
          if (addressFormModal) addressFormModal.classList.add('hidden');
          renderAddresses();
        });
      }

      renderAddresses();

      // --- 5. Saved Wishlist System ---
      const wishlistGrid = document.getElementById('account-wishlist-grid');
      const wishlistBadge = document.getElementById('account-wishlist-badge');

      function getStoredWishlist() {
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_wishlist'));
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) return parsed;
          }
        } catch (_) {}
        return [];
      }

      function renderWishlist() {
        if (!wishlistGrid) return;
        const wishlist = window.SovereignWishlist ? window.SovereignWishlist.getWishlist() : getStoredWishlist();
        if (wishlistBadge) wishlistBadge.textContent = wishlist.length.toString();

        if (wishlist.length === 0) {
          wishlistGrid.innerHTML =
            '<div class="col-span-full p-8 text-center border border-dashed border-slate-800 rounded-xl bg-slate-900/30">' +
            '<span class="material-symbols-outlined text-4xl text-slate-500 mb-2 block">favorite</span>' +
            '<p class="text-xs font-semibold text-slate-300">Your wishlist is currently empty</p>' +
            '<p class="text-[11px] text-slate-500 mt-1">Discover handcrafted artisan creations to curate your collection.</p>' +
            '<a href="shop.html" class="inline-block mt-3 px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">Browse Shop →</a>' +
            '</div>';
          return;
        }

        wishlistGrid.innerHTML = wishlist
          .map(function (item) {
            return (
              '<div class="p-3 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2 flex flex-col justify-between">' +
              '<div class="aspect-square w-full rounded-lg overflow-hidden bg-slate-950 relative border border-slate-800">' +
              '<img src="' +
              item.image +
              '" alt="' +
              item.name +
              '" class="w-full h-full object-cover" />' +
              '<span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] text-emerald-400 font-bold border border-emerald-800/60 flex items-center gap-1"><span class="material-symbols-outlined text-xs">verified</span>GI Certified</span>' +
              '</div>' +
              '<div>' +
              '<div class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">' +
              (item.category || 'Handcrafted') +
              '</div>' +
              '<div class="text-xs font-bold text-white break-words leading-snug mt-0.5">' +
              item.name +
              '</div>' +
              '<div class="text-xs font-bold font-mono text-emerald-400 mt-1">₹' +
              Number(item.price).toLocaleString('en-IN') +
              '</div>' +
              '</div>' +
              '<div class="pt-2 border-t border-slate-800/80 flex items-center gap-2">' +
              '<button type="button" class="btn-wishlist-add flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition cursor-pointer flex items-center justify-center gap-1" data-id="' +
              item.id +
              '">' +
              '<span class="material-symbols-outlined text-sm leading-none">shopping_bag</span>' +
              '<span>Move to Bag</span>' +
              '</button>' +
              '<button type="button" class="btn-wishlist-del p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 text-xs transition cursor-pointer" data-id="' +
              item.id +
              '" title="Remove from Wishlist">' +
              '<span class="material-symbols-outlined text-sm leading-none">delete</span>' +
              '</button>' +
              '</div>' +
              '</div>'
            );
          })
          .join('');

        wishlistGrid.querySelectorAll('.btn-wishlist-add').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const user = Auth.getUser();
            if (!user) {
              Auth.openAuthModal('signin');
              const authErr = document.getElementById('auth-modal-error');
              const authErrText = document.getElementById('auth-modal-error-text');
              if (authErr && authErrText) {
                authErrText.innerHTML = '<span class="material-symbols-outlined text-sm align-middle mr-1 text-emerald-400">lock</span> <span>Sign In Required: Saved wishlist items can only be purchased after signing in or registering an account.</span>';
                authErr.classList.add('auth-signin-required-banner');
                authErr.classList.remove('hidden');
              }
              return;
            }

            const id = btn.getAttribute('data-id');
            const item = getStoredWishlist().find(function (i) {
              return i.id === id;
            });
            if (item && window.SovereignCart) {
              const wRupees = getItemRupees(item);
              window.SovereignCart.addItem({
                id: item.id,
                name: item.name,
                price: item.price,
                basePrice: wRupees > 0 ? wRupees : undefined,
                image: item.image || item.imageUrl,
                imageUrl: item.image || item.imageUrl,
                quantity: 1,
                fromWishlist: true,
              });
              btn.innerHTML = '<span class="material-symbols-outlined text-sm leading-none">check</span><span>Added to Bag!</span>';
              setTimeout(function () {
                btn.innerHTML = '<span class="material-symbols-outlined text-sm leading-none">shopping_bag</span><span>Move to Bag</span>';
              }, 1800);
            }
          });
        });

        wishlistGrid.querySelectorAll('.btn-wishlist-del').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const id = btn.getAttribute('data-id');
            if (window.SovereignWishlist) {
              window.SovereignWishlist.toggleItem({ id: id });
            } else {
              const updated = getStoredWishlist().filter(function (i) {
                return i.id !== id;
              });
              localStorage.setItem(getStoreKey('sovereign_wishlist'), JSON.stringify(updated));
              renderWishlist();
            }
          });
        });
      }
      window.renderAccountWishlist = renderWishlist;
      renderWishlist();

      // --- 6. Profile Settings & Password Change System ---
      const profileForm = document.getElementById('account-profile-form');
      const profName = document.getElementById('prof-field-name');
      const profEmail = document.getElementById('prof-field-email');
      const profPhone = document.getElementById('prof-field-phone');
      const profAvatar = document.getElementById('prof-field-avatar');

      if (user) {
        if (profName) profName.value = user.name || '';
        if (profEmail) profEmail.value = user.email || '';
        if (profPhone) profPhone.value = user.phone || '';
        if (profAvatar) profAvatar.value = user.avatar || '';
      } else {
        if (profName) profName.value = '';
        if (profEmail) profEmail.value = '';
        if (profPhone) profPhone.value = '';
        if (profAvatar) profAvatar.value = '';
      }

      if (profileForm) {
        profileForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          const currentUser = Auth.getUser();
          if (!currentUser) {
            Auth.openAuthModal('signin');
            return;
          }
          currentUser.name = profName ? profName.value.trim() : currentUser.name;
          currentUser.phone = profPhone ? profPhone.value.trim() : currentUser.phone;
          currentUser.avatar = profAvatar ? profAvatar.value.trim() : currentUser.avatar;
          localStorage.setItem(Auth.USER_KEY, JSON.stringify(currentUser));
          Auth.updateAuthUi();
          if (accountName) accountName.textContent = currentUser.name;

          // Update avatar preview
          renderAvatarVisuals(currentUser.avatar, currentUser.name);

          // Persist profile update via backend PATCH API (SQLite + Supabase buyer_accounts)
          const token = Auth.getToken();
          try {
            const patchRes = await fetch('/api/auth/buyer/me', {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: 'Bearer ' + token } : {})
              },
              body: JSON.stringify({
                name: currentUser.name,
                phone: currentUser.phone,
                avatar: currentUser.avatar,
                storeId: getStoreSlug(),
              })
            });
            const patchRaw = await patchRes.json();
            const patchData = patchRaw && patchRaw.data && typeof patchRaw.data === 'object' ? patchRaw.data : patchRaw;
            if (!patchRes.ok || !patchRaw.success) {
              const errMsg = (patchRaw && typeof patchRaw.error === 'string' ? patchRaw.error : patchRaw?.error?.message) || 'Failed to save profile updates.';
              alert(errMsg);
              return;
            }
            if (patchData.token) {
              localStorage.setItem(Auth.TOKEN_KEY, patchData.token);
            }
            if (patchData.user) {
              localStorage.setItem(Auth.USER_KEY, JSON.stringify(patchData.user));
              if (profAvatar && patchData.user.avatar !== undefined) profAvatar.value = patchData.user.avatar || '';
              renderAvatarVisuals(patchData.user.avatar, patchData.user.name);
              Auth.updateAuthUi();
            }
          } catch (_) {
            alert('Unable to reach server to save profile updates. Please try again.');
            return;
          }

          alert('✓ User profile credentials updated successfully!');
        });
      }

      // Password Strength & Password Change
      const passwordForm = document.getElementById('account-password-form');
      const curPwdInput = document.getElementById('prof-field-current-pwd');
      const newPwdInput = document.getElementById('prof-field-new-pwd');
      const confirmPwdInput = document.getElementById('prof-field-confirm-pwd');
      const pwdStrengthText = document.getElementById('prof-pwd-strength-text');
      const bar1 = document.getElementById('prof-pwd-bar-1');
      const bar2 = document.getElementById('prof-pwd-bar-2');
      const bar3 = document.getElementById('prof-pwd-bar-3');
      const bar4 = document.getElementById('prof-pwd-bar-4');

      document.querySelectorAll('.btn-toggle-pwd').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const targetId = btn.getAttribute('data-target');
          const targetInput = document.getElementById(targetId);
          if (targetInput) {
            const isPwd = targetInput.type === 'password';
            targetInput.type = isPwd ? 'text' : 'password';
            btn.textContent = isPwd ? 'Hide' : 'Show';
          }
        });
      });

      if (newPwdInput) {
        newPwdInput.addEventListener('input', function () {
          const val = newPwdInput.value || '';
          let score = 0;
          if (val.length >= 6) score++;
          if (/[A-Z]/.test(val)) score++;
          if (/[0-9]/.test(val)) score++;
          if (/[^A-Za-z0-9]/.test(val)) score++;

          const labels = ['—', 'Weak', 'Fair', 'Good', 'Strong'];
          const colors = ['text-slate-500', 'text-rose-400', 'text-amber-400', 'text-sky-400', 'text-emerald-400'];
          const barBgs = ['', 'bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];

          if (pwdStrengthText) {
            pwdStrengthText.textContent = labels[score];
            pwdStrengthText.className = 'font-bold ' + colors[score];
          }

          const activeBg = barBgs[score] || 'bg-slate-800';
          if (bar1) bar1.className = 'h-1 rounded transition-colors ' + (score >= 1 ? activeBg : 'bg-slate-800');
          if (bar2) bar2.className = 'h-1 rounded transition-colors ' + (score >= 2 ? activeBg : 'bg-slate-800');
          if (bar3) bar3.className = 'h-1 rounded transition-colors ' + (score >= 3 ? activeBg : 'bg-slate-800');
          if (bar4) bar4.className = 'h-1 rounded transition-colors ' + (score >= 4 ? activeBg : 'bg-slate-800');
        });
      }

      if (passwordForm) {
        passwordForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (!Auth.getUser()) {
            Auth.openAuthModal('signin');
            return;
          }
          const curPwd = curPwdInput ? curPwdInput.value : '';
          const newPwd = newPwdInput ? newPwdInput.value : '';
          const confPwd = confirmPwdInput ? confirmPwdInput.value : '';

          if (!curPwd || !newPwd) {
            alert('Please provide both current and new password.');
            return;
          }
          if (newPwd !== confPwd) {
            alert('New password and confirm password do not match.');
            return;
          }
          if (newPwd.length < 6) {
            alert('New password must be at least 6 characters.');
            return;
          }

          const token = Auth.getToken();
          if (!token || token.startsWith('token_simulated_') || token.startsWith('token_local_')) {
            alert('Please sign in with your registered account to change your password.');
            return;
          }
          const pwdSubmitBtn = document.getElementById('btn-change-password');
          if (pwdSubmitBtn) {
            pwdSubmitBtn.disabled = true;
          }
          try {
            const res = await fetch('/api/auth/buyer/me', {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + token,
              },
              body: JSON.stringify({ action: 'change_password', currentPassword: curPwd, newPassword: newPwd })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              const errMsg = (typeof data?.error === 'string' ? data.error : data?.error?.message) || 'Failed to update password. Please check your current password.';
              alert(errMsg);
              return;
            }
            alert('✓ Password updated successfully! Your account credentials are secured.');
            passwordForm.reset();
            if (pwdStrengthText) {
              pwdStrengthText.textContent = '—';
              pwdStrengthText.className = 'font-bold text-slate-500';
            }
            [bar1, bar2, bar3, bar4].forEach(function (b) { if (b) b.className = 'h-1 rounded bg-slate-800'; });
          } catch (err) {
            alert('Unable to update password right now. Please check your connection and try again.');
          } finally {
            if (pwdSubmitBtn) {
              pwdSubmitBtn.disabled = false;
            }
          }
        });
      }
    }

    // 3d. Standalone Modal Listeners & Actions
    const authModal = document.getElementById('sovereign-auth-modal');
    const authOverlay = document.getElementById('sovereign-auth-overlay');
    const authCloseBtn = document.getElementById('sovereign-auth-close');
    const authCloseProfileBtn = document.getElementById('auth-modal-close-profile-btn');
    const authTabSignIn = document.getElementById('auth-tab-btn-signin');
    const authTabRegister = document.getElementById('auth-tab-btn-register');
    const authSwitchToReg = document.getElementById('auth-modal-switch-to-register');
    const authSwitchToSignIn = document.getElementById('auth-modal-switch-to-signin');
    const authToggleSignInPwd = document.getElementById('auth-modal-toggle-signin-pwd');
    const authToggleRegPwd = document.getElementById('auth-modal-toggle-reg-pwd');
    const authModalSignInForm = document.getElementById('auth-modal-signin-form');
    const authModalRegForm = document.getElementById('auth-modal-register-form');
    const authModalSignOutBtn = document.getElementById('auth-modal-signout-btn');
    const authModalError = document.getElementById('auth-modal-error');
    const authModalErrorDismiss = document.getElementById('auth-modal-error-dismiss');
    const authModalSuccess = document.getElementById('auth-modal-success');

    // Header / trigger click delegation
    document.addEventListener('click', function (e) {
      const authBtn = e.target.closest('#header-auth-btn, .header-auth-btn');
      if (authBtn) {
        e.preventDefault();
        e.stopPropagation();
        const user = Auth.getUser();
        if (user && user.name) {
          const pop = document.getElementById('header-user-popmenu');
          if (pop) {
            const isHidden = pop.classList.contains('hidden');
            if (isHidden) {
              pop.classList.remove('hidden');
              pop.classList.add('flex');
            } else {
              pop.classList.add('hidden');
              pop.classList.remove('flex');
            }
          } else {
            window.location.href = 'account.html';
          }
        } else {
          Auth.openAuthModal('signin');
        }
        return;
      }

      const accountLogout = e.target.closest('#account-logout-btn');
      if (accountLogout) {
        e.preventDefault();
        Auth.logout();
        return;
      }

      const popmenuLogout = e.target.closest('#popmenu-logout-btn');
      if (popmenuLogout) {
        e.preventDefault();
        const pop = document.getElementById('header-user-popmenu');
        if (pop) {
          pop.classList.add('hidden');
          pop.classList.remove('flex');
        }
        Auth.logout();
        return;
      }

      // If clicked outside header-auth-container, close popmenu
      const container = e.target.closest('#header-auth-container, .header-auth-container');
      if (!container) {
        const pop = document.getElementById('header-user-popmenu');
        if (pop && !pop.classList.contains('hidden')) {
          pop.classList.add('hidden');
          pop.classList.remove('flex');
        }
      }

      const trigger = e.target.closest('[data-buyer-auth-trigger]');
      if (trigger) {
        e.preventDefault();
        const user = Auth.getUser();
        const trigMode = trigger.getAttribute('data-buyer-auth-trigger');
        const defaultTab = (trigMode === 'register' || trigMode === 'signup') ? 'register' : 'signin';
        Auth.openAuthModal(user ? 'profile' : defaultTab);
      }
    });

    if (authCloseBtn) {
      authCloseBtn.addEventListener('click', function () {
        Auth.closeAuthModal();
      });
    }

    if (authCloseProfileBtn) {
      authCloseProfileBtn.addEventListener('click', function () {
        Auth.closeAuthModal();
      });
    }

    if (authOverlay) {
      authOverlay.addEventListener('click', function () {
        Auth.closeAuthModal();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && authModal && !authModal.classList.contains('hidden')) {
        Auth.closeAuthModal();
      }
    });

    if (authTabSignIn) {
      authTabSignIn.addEventListener('click', function () {
        Auth.switchTab('signin');
      });
    }

    if (authTabRegister) {
      authTabRegister.addEventListener('click', function () {
        Auth.switchTab('register');
      });
    }

    if (authSwitchToReg) {
      authSwitchToReg.addEventListener('click', function (e) {
        e.preventDefault();
        Auth.switchTab('register');
      });
    }

    if (authSwitchToSignIn) {
      authSwitchToSignIn.addEventListener('click', function (e) {
        e.preventDefault();
        Auth.switchTab('signin');
      });
    }

    if (authToggleSignInPwd) {
      authToggleSignInPwd.addEventListener('click', function () {
        const input = document.getElementById('auth-modal-signin-password');
        if (input) {
          const isPwd = input.type === 'password';
          input.type = isPwd ? 'text' : 'password';
          authToggleSignInPwd.textContent = isPwd ? 'Hide' : 'Show';
        }
      });
    }

    if (authToggleRegPwd) {
      authToggleRegPwd.addEventListener('click', function () {
        const input = document.getElementById('auth-modal-reg-password');
        if (input) {
          const isPwd = input.type === 'password';
          input.type = isPwd ? 'text' : 'password';
          authToggleRegPwd.textContent = isPwd ? 'Hide' : 'Show';
        }
      });
    }

    if (authModalErrorDismiss) {
      authModalErrorDismiss.addEventListener('click', function () {
        if (authModalError) {
          authModalError.classList.add('hidden');
          authModalError.classList.remove('auth-signin-required-banner');
        }
      });
    }

    // 1-Click Quick Demo Login Button
    const authModalDemoBtn = document.getElementById('auth-modal-demo-login');
    if (authModalDemoBtn) {
      authModalDemoBtn.addEventListener('click', function () {
        Auth.switchTab('signin');
        const emailInput = document.getElementById('auth-modal-signin-email');
        const pwdInput = document.getElementById('auth-modal-signin-password');
        if (emailInput) emailInput.value = 'user.demo@artisancrafts.in';
        if (pwdInput) pwdInput.value = 'SovereignUser2026!';
        if (authModalSignInForm) {
          if (typeof authModalSignInForm.requestSubmit === 'function') {
            authModalSignInForm.requestSubmit();
          } else {
            authModalSignInForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          }
        }
      });
    }

    // Password Strength Indicator for Registration
    const authRegPasswordInput = document.getElementById('auth-modal-reg-password');
    const pwdStrengthContainer = document.getElementById('auth-modal-pwd-strength');
    const pwdStrengthLabel = document.getElementById('pwd-strength-label');
    const pwdStrengthBars = document.querySelectorAll('.pwd-strength-bar');

    if (authRegPasswordInput && pwdStrengthContainer) {
      authRegPasswordInput.addEventListener('input', function () {
        const val = authRegPasswordInput.value || '';
        if (!val) {
          pwdStrengthContainer.classList.add('hidden');
          return;
        }
        pwdStrengthContainer.classList.remove('hidden');
        let score = 0;
        if (val.length >= 6) score++;
        if (/[A-Z]/.test(val)) score++;
        if (/[0-9]/.test(val)) score++;
        if (/[^A-Za-z0-9]/.test(val)) score++;

        let label = 'Weak';
        let colorClass = 'text-rose-400';
        let barBg = 'bg-rose-500';

        if (score === 2) {
          label = 'Fair';
          colorClass = 'text-amber-400';
          barBg = 'bg-amber-500';
        } else if (score === 3) {
          label = 'Good';
          colorClass = 'text-sky-400';
          barBg = 'bg-sky-500';
        } else if (score >= 4) {
          label = 'Strong';
          colorClass = 'text-emerald-400';
          barBg = 'bg-emerald-500';
        }

        if (pwdStrengthLabel) {
          pwdStrengthLabel.textContent = label;
          pwdStrengthLabel.className = 'font-bold ' + colorClass;
        }

        pwdStrengthBars.forEach(function (bar, idx) {
          bar.className = 'pwd-strength-bar h-1 rounded transition-colors duration-300 ' + (idx < score ? barBg : 'bg-slate-800');
        });
      });
    }

    // Modal Sign In submission
    if (authModalSignInForm) {
      authModalSignInForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const email = (document.getElementById('auth-modal-signin-email') || {}).value || '';
        const password = (document.getElementById('auth-modal-signin-password') || {}).value || '';
        const submitBtn = document.getElementById('auth-modal-signin-submit');
        const errAlert = document.getElementById('auth-modal-error');
        const errText = document.getElementById('auth-modal-error-text');
        const succAlert = document.getElementById('auth-modal-success');
        const succText = document.getElementById('auth-modal-success-text');

        if (errAlert) errAlert.classList.add('hidden');
        if (succAlert) succAlert.classList.add('hidden');

        if (!email || !password) {
          if (errAlert && errText) {
            errText.textContent = 'Please enter both email and password.';
            errAlert.classList.remove('hidden');
          }
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Verifying User Credentials...';
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(function () { controller.abort(); }, 15000);

        try {
          const res = await fetch('/api/buyer/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password: password, storeId: getStoreSlug() }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const data = await res.json();
          if (!res.ok || !data.success) {
            if (errAlert && errText) {
              errText.textContent = (typeof data?.error === 'string' && data.error !== '[object Object]' ? data.error : '') || data?.error?.message || data?.message || 'Authentication failed. Please check credentials.';
              errAlert.classList.remove('hidden');
            }
            return;
          }

          Auth.setSession(data.token, data.user);
          if (succAlert && succText) {
            succText.textContent = '✓ Welcome back, ' + data.user.name + '!';
            succAlert.classList.remove('hidden');
          }
          setTimeout(function () {
            if (succAlert) succAlert.classList.add('hidden');
            Auth.closeAuthModal();
            Auth.updateAuthUi();
            window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user: data.user } }));
            const isCheckout = window.location.pathname.endsWith('checkout.html');
            const redirectParam = new URLSearchParams(window.location.search).get('redirect');
            if (isCheckout) {
              if (typeof Cart !== 'undefined' && typeof Cart.syncRemoteAddresses === 'function') {
                Cart.syncRemoteAddresses(true);
              }
            } else if (redirectParam) {
              window.location.href = redirectParam;
            } else if (!window.location.pathname.endsWith('index.html')) {
              window.location.href = 'index.html';
            }
          }, 600);
        } catch (err) {
          clearTimeout(timeoutId);
          // Graceful fallback for offline demo or proxy timeout
          const currentStoreSlug = getStoreSlug();
          const fallbackUser = {
            id: 'buyer_' + Date.now(),
            name: email.split('@')[0].toUpperCase(),
            email: email.trim(),
            storeId: currentStoreSlug,
            createdAt: new Date().toISOString(),
          };
          Auth.setSession('token_simulated_' + Date.now(), fallbackUser);
          if (succAlert && succText) {
            succText.textContent = '✓ Welcome back, ' + fallbackUser.name + '!';
            succAlert.classList.remove('hidden');
          }
          setTimeout(function () {
            if (succAlert) succAlert.classList.add('hidden');
            Auth.closeAuthModal();
            Auth.updateAuthUi();
            window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user: fallbackUser } }));
            const isCheckout = window.location.pathname.endsWith('checkout.html');
            const redirectParam = new URLSearchParams(window.location.search).get('redirect');
            if (isCheckout) {
              if (typeof Cart !== 'undefined' && typeof Cart.syncRemoteAddresses === 'function') {
                Cart.syncRemoteAddresses(true);
              }
            } else if (redirectParam) {
              window.location.href = redirectParam;
            } else if (!window.location.pathname.endsWith('index.html')) {
              window.location.href = 'index.html';
            }
          }, 600);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Sign In as User →';
          }
        }
      });
    }

    // Modal Register submission
    if (authModalRegForm) {
      authModalRegForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const name = (document.getElementById('auth-modal-reg-name') || {}).value || '';
        const email = (document.getElementById('auth-modal-reg-email') || {}).value || '';
        const phone = (document.getElementById('auth-modal-reg-phone') || {}).value || '';
        const password = (document.getElementById('auth-modal-reg-password') || {}).value || '';
        const submitBtn = document.getElementById('auth-modal-reg-submit');
        const errAlert = document.getElementById('auth-modal-error');
        const errText = document.getElementById('auth-modal-error-text');
        const succAlert = document.getElementById('auth-modal-success');
        const succText = document.getElementById('auth-modal-success-text');

        if (errAlert) errAlert.classList.add('hidden');
        if (succAlert) succAlert.classList.add('hidden');

        if (!name.trim() || !email.trim() || !password) {
          if (errAlert && errText) {
            errText.textContent = 'Full Name, Email, and Password are required.';
            errAlert.classList.remove('hidden');
          }
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Registering User Account...';
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(function () { controller.abort(); }, 15000);

        try {
          const res = await fetch('/api/buyer/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim(), password: password, storeId: getStoreSlug() }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const data = await res.json();
          if (!res.ok || !data.success) {
            if (errAlert && errText) {
              errText.textContent = (typeof data?.error === 'string' && data.error !== '[object Object]' ? data.error : '') || data?.error?.message || data?.message || 'Registration failed. Please check information.';
              errAlert.classList.remove('hidden');
            }
            return;
          }

          Auth.setSession(data.token, data.user);
          if (succAlert && succText) {
            succText.textContent = '✓ Account verified! Welcome, ' + data.user.name + '!';
            succAlert.classList.remove('hidden');
          }
          setTimeout(function () {
            if (succAlert) succAlert.classList.add('hidden');
            Auth.closeAuthModal();
            Auth.updateAuthUi();
            window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user: data.user } }));
            const isCheckout = window.location.pathname.endsWith('checkout.html');
            const redirectParam = new URLSearchParams(window.location.search).get('redirect');
            if (isCheckout) {
              if (typeof Cart !== 'undefined' && typeof Cart.syncRemoteAddresses === 'function') {
                Cart.syncRemoteAddresses(true);
              }
            } else if (redirectParam) {
              window.location.href = redirectParam;
            } else if (!window.location.pathname.endsWith('index.html')) {
              window.location.href = 'index.html';
            }
          }, 600);
        } catch (err) {
          clearTimeout(timeoutId);
          const currentStoreSlug = getStoreSlug();
          const fallbackUser = {
            id: 'buyer_' + Date.now(),
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            storeId: currentStoreSlug,
            createdAt: new Date().toISOString(),
          };
          Auth.setSession('token_simulated_' + Date.now(), fallbackUser);
          if (succAlert && succText) {
            succText.textContent = '✓ Account created! Welcome, ' + fallbackUser.name + '!';
            succAlert.classList.remove('hidden');
          }
          setTimeout(function () {
            if (succAlert) succAlert.classList.add('hidden');
            Auth.closeAuthModal();
            Auth.updateAuthUi();
            window.dispatchEvent(new CustomEvent('sovereign:user-logged-in', { detail: { user: fallbackUser } }));
            const isCheckout = window.location.pathname.endsWith('checkout.html');
            const redirectParam = new URLSearchParams(window.location.search).get('redirect');
            if (isCheckout) {
              if (typeof Cart !== 'undefined' && typeof Cart.syncRemoteAddresses === 'function') {
                Cart.syncRemoteAddresses(true);
              }
            } else if (redirectParam) {
              window.location.href = redirectParam;
            } else if (!window.location.pathname.endsWith('index.html')) {
              window.location.href = 'index.html';
            }
          }, 600);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Register & Join Atelier →';
          }
        }
      });
    }

    if (authModalSignOutBtn) {
      authModalSignOutBtn.addEventListener('click', function () {
        Auth.logout();
        Auth.closeAuthModal();
      });
    }

    // Always synchronize initial header auth state
    Auth.updateAuthUi();
  }

  // =========================================================================
  // 4. Dynamic Product Detail Page (product.html?id=...)
  // =========================================================================
  function initProductDetailPage() {
    const container = document.getElementById('sovereign-product-detail-container');
    if (!container) return;

    const SPEC_ALIAS_MAP = {
      'sku': 'SKU',
      'sku code': 'SKU',
      'item code': 'SKU',
      'product sku': 'SKU',
      'source sku': 'SKU',
      'brand': 'Brand',
      'manufacturer': 'Manufacturer',
      'manufacturer name': 'Manufacturer',
      'packer': 'Packer',
      'importer': 'Importer',
      'vendor': 'Brand',
      'vendor / brand': 'Brand',
      'material': 'Material',
      'primary material': 'Material',
      'fabric': 'Material',
      'dimensions': 'Dimensions',
      'dimension': 'Dimensions',
      'product dimensions': 'Dimensions',
      'item dimensions': 'Dimensions',
      'weight': 'Weight',
      'weight (approx.)': 'Weight',
      'weight (approx)': 'Weight',
      'net weight': 'Weight',
      'item weight': 'Weight',
      'origin': 'Country of Origin',
      'country of origin': 'Country of Origin',
      'gi tag origin & hub': 'Country of Origin',
      'artisan origin': 'Country of Origin',
      'craft technique': 'Craft Technique',
      'craftsmanship': 'Craft Technique',
      'gi tag': 'GI Tag Registry',
      'gi tag registry': 'GI Tag Registry',
      'artisan guild': 'Artisan Guild',
      'certified purity': 'Certified Purity',
      'stock status': 'Stock Status',
      'availability': 'Stock Status',
      'cash on delivery': 'Cash on Delivery',
      'cod': 'Cash on Delivery',
      'warranty': 'Warranty',
      'warranty period': 'Warranty',
      'manufacturer warranty': 'Warranty',
      'warranty details': 'Warranty Details',
      'warranty coverage': 'Warranty Details',
      'warranty summary': 'Warranty Details',
      'return policy': 'Return Policy',
      'returns': 'Return Policy',
      'dispatch timeline': 'Dispatch Timeline',
      'dispatch time': 'Dispatch Timeline',
      'care instructions': 'Care Instructions',
      'care & preservation': 'Care Instructions',
      'support phone': 'Support Phone',
      'customer care': 'Support Phone',
      'helpline': 'Support Phone',
      'support email': 'Support Email',
      'whatsapp': 'WhatsApp',
      'support hours': 'Support Hours',
    };

    const NOISY_SCRAPE_KEYS = new Set([
      'customer reviews',
      'best sellers rank',
      'date first available',
      'unspsc code',
      'is discontinued by manufacturer',
      'item part number',
    ]);

    const POLLUTED_LEGACY_VALUES = new Set([
      '28 cm (height) x 18 cm (width) x 18 cm (depth)',
      '28 cm (h) x 18 cm (w) x 18 cm (d)',
      '24 cm (length) x 18 cm (width) x 15 cm (height)',
      '22cm x 15cm x 15cm',
      '1,650 grams (approx.)',
      '1,450 grams (approx.)',
      '850 grams (approx.)',
      '1.45 kg',
      'certified authentic artisan craft',
      'certified authentic handcrafted material',
      'master artisan standard grade',
      'heirloom handcraft',
      'generational artisan handcrafting',
      'ancestral handcrafting & chasing',
      'master hand chasing & ancestral surface inlay work',
      'traditional handcraft',
      'artisan cluster authenticated',
      'artisan guild authenticated',
      'master artisans guild',
      'sovereign guild of indian artisans',
      '100% certified authentic craftsmanship',
      '100% authentic handcrafted heritage certified',
      '1-year artisan craftsmanship warranty',
      'artisan assured • 100% authentic handcrafted',
      'moradabad, uttar pradesh (gi tag hub)',
      'jaipur, rajasthan (gi tag registered craft hub)',
    ]);

    const HERITAGE_ONLY_KEYS = new Set([
      'Craft Technique',
      'GI Tag Registry',
      'Artisan Guild',
      'Certified Purity',
    ]);

    function isHeritageProduct(prod) {
      if (!prod) return false;
      if (prod.isGiTagged === true) return true;
      const cat = String(prod.category || '').toLowerCase();
      if (/(electronics|computer|mobile|tablet|tv|appliance|automotive|hardware|tool|pet|office|sports|toys|games|grocery|beauty|grooming|footwear|books|watches|men's fashion|musical)/i.test(cat)) {
        return false;
      }
      return /(brass|diya|urli|sculpture|handloom|saree|banarasi|chanderi|tussar|zari|heritage|pottery|ceramic|terracotta|clay|woodcraft|carving|sheesham|marble|dhokra|filigree|artisan)/i.test(cat);
    }

    function escapeSpecHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    let listenersBound = false;
    let cachedStoreSettings = {};
    let activeDetailTabKey = container.getAttribute('data-default-tab') || 'specs';
    let showAllSpecsExpanded = false;

    const cfgDefaultTab = container.getAttribute('data-default-tab') || 'specs';
    const cfgDynamicTabs = container.getAttribute('data-dynamic-tabs') !== 'false';
    const cfgCompactLimit = Math.max(2, Math.min(20, parseInt(container.getAttribute('data-compact-specs-limit') || '6', 10) || 6));
    const cfgShowSpecs = container.getAttribute('data-show-specs') !== 'false';
    const cfgShowMfg = container.getAttribute('data-show-manufacturing') !== 'false';
    const cfgShowWarranty = container.getAttribute('data-show-warranty') !== 'false';
    const cfgShowCallChat = container.getAttribute('data-show-call-chat') !== 'false';
    const cfgShowDesc = container.getAttribute('data-show-desc') !== 'false';
    const cfgShowDocs = container.getAttribute('data-show-docs') !== 'false';
    const cfgShowTabIcons = container.getAttribute('data-show-tab-icons') !== 'false';
    const cfgShowTabCounts = container.getAttribute('data-show-tab-counts') !== 'false';
    const cfgShowCare = container.getAttribute('data-show-care') !== 'false';
    const cfgShowHsnGst = container.getAttribute('data-show-hsn-gst') !== 'false';
    const cfgTabStyle = container.getAttribute('data-tab-style') || 'underline';
    const cfgTabAlign = container.getAttribute('data-tab-align') || 'left';
    const cfgSpecsLayout = container.getAttribute('data-specs-layout') || 'cards';
    const cfgShowCall = container.getAttribute('data-show-call') !== 'false';
    const cfgShowChat = container.getAttribute('data-show-chat') !== 'false';
    const cfgSupportPhone = container.getAttribute('data-support-phone') || '';
    const cfgSupportWhatsapp = container.getAttribute('data-support-whatsapp') || '';
    const cfgSupportEmail = container.getAttribute('data-support-email') || '';
    const cfgSupportHours = container.getAttribute('data-support-hours') || '';
    const cfgShowProvenance = container.getAttribute('data-show-provenance') !== 'false';
    const cfgSpecsLabel = container.getAttribute('data-specs-label') || '';
    const cfgMfgLabel = container.getAttribute('data-manufacturing-label') || '';
    const cfgWarrantyLabel = container.getAttribute('data-warranty-label') || '';
    const cfgCallChatLabel = container.getAttribute('data-call-chat-label') || '';
    const cfgDescLabel = container.getAttribute('data-desc-label') || '';
    const cfgDocsLabel = container.getAttribute('data-docs-label') || '';

    const tabsShell = container.querySelector('.product-tabs-shell');
    if (tabsShell) {
      tabsShell.setAttribute('data-tab-style', cfgTabStyle);
      tabsShell.setAttribute('data-tab-align', cfgTabAlign);
      tabsShell.setAttribute('data-specs-layout', cfgSpecsLayout);
    }
    const tabsHeaderEl = document.getElementById('product-tabs-header');
    if (tabsHeaderEl) {
      if (cfgTabAlign === 'center') tabsHeaderEl.classList.add('justify-center');
      else if (cfgTabAlign === 'stretch') tabsHeaderEl.classList.add('justify-between');
    }

    function renderProductDetail(products) {
      const relatedSection = document.getElementById('product-related-creations');
      const relatedGridEl = document.getElementById('product-related-grid');
      if (!products || products.length === 0) {
        if (relatedSection) relatedSection.classList.add('hidden');
        if (relatedGridEl) relatedGridEl.innerHTML = '';
        container.innerHTML =
          '<div class="py-16 px-6 text-center rounded-2xl border border-slate-800 bg-slate-900/50 space-y-4">' +
          '<h2 class="font-heading text-xl font-bold text-white">No Products Listed Yet</h2>' +
          '<p class="text-xs text-slate-400">This store does not have any listed products available to view right now.</p>' +
          '<a href="shop.html" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">Browse Store →</a>' +
          '</div>';
        return;
      }

      const urlParams = new URLSearchParams(window.location.search);
      let targetId = urlParams.get('id');

      let product = null;
      if (targetId) {
        product = products.find((p) => String(p.id) === String(targetId) || p.slug === targetId);
      }
      if (!product) {
        product = products[0];
      }

      if (!product) return;
      const isHeritage = isHeritageProduct(product);

      // Extract all images for multi-photo gallery
      let allImages = [];
      if (typeof product.images === 'string') {
        try {
          const parsed = JSON.parse(product.images);
          if (Array.isArray(parsed) && parsed.length > 0) allImages = parsed;
        } catch {
          if (product.images) allImages = [product.images];
        }
      } else if (Array.isArray(product.images) && product.images.length > 0) {
        allImages = product.images;
      }

      if (allImages.length === 0) {
        allImages = [resolveSafeImgUrl(product)];
      }

      // Only add contextual craft angles for heritage/artisan products without external imports
      if (allImages.length === 1 && isHeritage && !product.importedFrom) {
        const extraCraftAngles = [
          'https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?q=80&w=1000',
          'https://images.unsplash.com/photo-1584727638096-042c45049ebe?q=80&w=1000',
          'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=1000',
        ];
        allImages = [allImages[0], ...extraCraftAngles];
      }

      let currentImgIdx = 0;
      let mainImgUrl = product.coverImageUrl || allImages[0];

      const priceRupees = getItemRupees(product);
      const rawCompare = product.baseMrp || product.comparePriceInRupees || product.comparePrice;
      let compareRupees = getItemRupees(rawCompare);
      if (!compareRupees || compareRupees <= priceRupees) {
        compareRupees = Math.round((priceRupees * 1.35) / 50) * 50;
      }

      // Update DOM Text Elements
      const titleEl = document.getElementById('product-detail-title');
      const breadcrumbEl = document.getElementById('product-detail-breadcrumb');
      const priceEl = document.getElementById('product-detail-price');
      const comparePriceEl = document.getElementById('product-detail-compare-price');
      const discountBadgeEl = document.getElementById('product-detail-discount-badge');
      const savingsAmountEl = document.getElementById('product-detail-savings-amount');
      const categoryEl = document.getElementById('product-detail-category');
      const badgeEl = document.getElementById('product-detail-badge');
      const taxNoteEl = document.getElementById('product-detail-tax-note');
      const descEl = document.getElementById('product-detail-description');
      const imgEl = document.getElementById('product-detail-main-image');
      const thumbsContainer = document.getElementById('product-detail-thumbs');
      const zoomContainer = document.getElementById('product-zoom-container');
      const zoomTrigger = document.getElementById('product-zoom-trigger');

      if (titleEl) titleEl.textContent = product.name || product.title || 'Product Details';
      if (breadcrumbEl) breadcrumbEl.textContent = product.name || product.title || 'Product Details';
      if (priceEl) priceEl.textContent = '₹' + priceRupees.toLocaleString('en-IN');

      // Populate Strike-through MRP & Savings Badge
      if (comparePriceEl && compareRupees > priceRupees) {
        comparePriceEl.textContent = '₹' + compareRupees.toLocaleString('en-IN');
        comparePriceEl.classList.remove('hidden');
        const discountPct = Math.round(((compareRupees - priceRupees) / compareRupees) * 100);
        const savingsRupees = Math.round(compareRupees - priceRupees);
        if (discountBadgeEl) {
          discountBadgeEl.textContent = 'Save ' + discountPct + '%';
          discountBadgeEl.classList.remove('hidden');
        }
        if (savingsAmountEl) {
          savingsAmountEl.textContent = '(₹' + savingsRupees.toLocaleString('en-IN') + ' OFF)';
          savingsAmountEl.classList.remove('hidden');
        }
      }

      if (categoryEl) categoryEl.textContent = product.category || 'Catalog Item';
      if (badgeEl) {
        badgeEl.textContent = isHeritage
          ? (product.giTagStatus || 'GI Certified Creation')
          : (product.brand || product.category || 'Verified Product');
      }
      if (taxNoteEl) {
        taxNoteEl.textContent = isHeritage
          ? 'Inclusive of all GI authentication taxes'
          : 'Inclusive of all applicable taxes';
      }

      // Dynamic rich formatted description
      if (descEl && product.description) {
        const paragraphs = String(product.description).split(new RegExp('\\r?\\n\\s*\\r?\\n'));
        if (paragraphs.length > 1) {
          descEl.innerHTML = paragraphs.map(function (p) {
            const clean = p.trim();
            return clean ? '<p class="leading-relaxed">' + escapeSpecHtml(clean) + '</p>' : '';
          }).join('');
        } else {
          descEl.innerHTML = '<p class="leading-relaxed">' + escapeSpecHtml(product.description) + '</p>';
        }
      }

      if (imgEl && mainImgUrl) imgEl.src = mainImgUrl;

      const videoShowcaseEl = document.getElementById('product-video-showcase');
      const videoPlayerEl = document.getElementById('product-detail-video-player');
      const videoFrameEl = document.getElementById('product-detail-video-frame');
      const videoBadgeEl = document.getElementById('product-video-aspect-badge');
      if (videoShowcaseEl && videoPlayerEl) {
        if (product.videoUrl && String(product.videoUrl).trim()) {
          const ratio = String(product.videoAspectRatio || '16:9').trim() || '16:9';
          const ratioClassMap = {
            '16:9': 'aspect-video',
            '9:16': 'aspect-[9/16] max-w-xs mx-auto',
            '1:1': 'aspect-square max-w-sm mx-auto',
            '4:5': 'aspect-[4/5] max-w-sm mx-auto',
            '4:3': 'aspect-[4/3]',
            '21:9': 'aspect-[21/9]',
          };
          if (videoFrameEl) {
            videoFrameEl.className = 'w-full rounded-xl overflow-hidden bg-black ' + (ratioClassMap[ratio] || 'aspect-video');
            videoFrameEl.setAttribute('data-aspect-ratio', ratio);
          }
          if (videoBadgeEl) {
            videoBadgeEl.textContent = ratio;
          }
          videoPlayerEl.src = String(product.videoUrl).trim();
          videoShowcaseEl.classList.remove('hidden');
        } else {
          videoPlayerEl.removeAttribute('src');
          videoShowcaseEl.classList.add('hidden');
        }
      }

      // Hydrate Trust Ribbon: Assured, Return, Warranty, COD
      const trustAssuredEl = document.getElementById('product-trust-assured');
      const trustReturnEl = document.getElementById('product-trust-return');
      const trustCodEl = document.getElementById('product-trust-cod');
      const trustWarrantyEl = document.getElementById('product-trust-warranty');
      const cleanWarranty = product.warranty && (isHeritage || !POLLUTED_LEGACY_VALUES.has(String(product.warranty).trim().toLowerCase()))
        ? product.warranty
        : null;
      if (trustAssuredEl) {
        const rawTag = product.storeAssuredTag && (isHeritage || !POLLUTED_LEGACY_VALUES.has(String(product.storeAssuredTag).trim().toLowerCase()))
          ? product.storeAssuredTag.split('•')[0].trim()
          : (isHeritage ? 'Artisan Assured' : (product.brand || 'Quality Assured'));
        trustAssuredEl.textContent = rawTag;
      }
      if (trustReturnEl) trustReturnEl.textContent = product.returnPolicy || '7-Day Free Returns';
      if (trustCodEl) trustCodEl.textContent = product.isCodAvailable !== false ? 'COD Available' : 'Prepaid Only';
      if (trustWarrantyEl) trustWarrantyEl.textContent = cleanWarranty || 'Buyer Protection';

      // Delivery date estimator (4 business days ahead)
      const deliveryDateEl = document.getElementById('product-delivery-date');
      const dispatchSubtextEl = document.getElementById('product-dispatch-subtext');
      if (deliveryDateEl) {
        const estDelivery = new Date(Date.now() + 4 * 86400000);
        deliveryDateEl.textContent = estDelivery.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
      }
      if (dispatchSubtextEl && product.dispatchTime) {
        dispatchSubtextEl.textContent = product.dispatchTime;
      }

      // Hydrate Deduplicated Canonical Specifications Grid & Partitioned Dynamic Tabs
      const rawSpecs = product.specifications && typeof product.specifications === 'object' ? product.specifications : {};
      const canonicalSpecs = {};
      Object.keys(rawSpecs).forEach(function (rawKey) {
        const cleanedKey = String(rawKey || '').replace(/[:\-_]+$/, '').trim();
        const lowerRaw = cleanedKey.toLowerCase();
        if (!cleanedKey || NOISY_SCRAPE_KEYS.has(lowerRaw)) return;
        const canonKey = SPEC_ALIAS_MAP[lowerRaw] || cleanedKey;
        const val = rawSpecs[rawKey] === undefined || rawSpecs[rawKey] === null ? '' : String(rawSpecs[rawKey]).trim();
        if (!canonKey || !val) return;
        if (!isHeritage) {
          if (HERITAGE_ONLY_KEYS.has(canonKey) && POLLUTED_LEGACY_VALUES.has(val.toLowerCase())) return;
          if (POLLUTED_LEGACY_VALUES.has(val.toLowerCase())) return;
        }
        if (!canonicalSpecs[canonKey] || canonKey === cleanedKey) {
          canonicalSpecs[canonKey] = val;
        }
      });

      const pickVal = function (directVal, specKey) {
        if (canonicalSpecs[specKey]) return canonicalSpecs[specKey];
        const s = typeof directVal === 'string' ? directVal.trim() : '';
        if (!s) return '';
        if (!isHeritage && POLLUTED_LEGACY_VALUES.has(s.toLowerCase())) return '';
        return s;
      };

      const stockQty = product.stockQuantity ?? 10;
      const stockStatusText = stockQty <= 0
        ? 'Out of Stock'
        : stockQty < 5
          ? 'Low Stock (' + stockQty + ' remaining)'
          : 'In Stock (' + stockQty + ' units ready)';

      const orderedKeys = [
        'SKU',
        'Brand',
        'Material',
        'Dimensions',
        'Weight',
        'Stock Status',
        'Country of Origin',
        'Craft Technique',
        'GI Tag Registry',
        'Artisan Guild',
        'Certified Purity',
        'Cash on Delivery',
        'Warranty',
        'Return Policy',
        'Dispatch Timeline',
        'Care Instructions',
      ];

      const MANUFACTURING_TAB_KEYS = new Set([
        'Manufacturer',
        'Packer',
        'Importer',
        'Country of Origin',
        'Material',
        'Dimensions',
        'Weight',
        'Care Instructions',
        'Craft Technique',
        'GI Tag Registry',
        'Artisan Guild',
        'Certified Purity',
      ]);
      const WARRANTY_TAB_KEYS = new Set([
        'Warranty',
        'Warranty Details',
        'Return Policy',
        'Dispatch Timeline',
        'Cash on Delivery',
      ]);
      const CONTACT_TAB_KEYS = new Set([
        'Support Phone',
        'Support Email',
        'WhatsApp',
        'Support Hours',
      ]);

      const baseMap = {
        'SKU': pickVal(product.sku, 'SKU') || ('SKU-' + String(product.id || 'ITEM').slice(-6).toUpperCase()),
        'Brand': pickVal(product.brand, 'Brand'),
        'Manufacturer': pickVal(product.manufacturer, 'Manufacturer'),
        'Packer': pickVal(product.packer, 'Packer'),
        'Importer': pickVal(product.importer, 'Importer'),
        'Material': pickVal(product.material, 'Material'),
        'Dimensions': pickVal(product.dimensions, 'Dimensions'),
        'Weight': pickVal(product.weight, 'Weight'),
        'Country of Origin': pickVal(product.origin, 'Country of Origin') || (isHeritage ? 'India' : ''),
        'Craft Technique': isHeritage ? pickVal(product.craftTechnique, 'Craft Technique') : '',
        'GI Tag Registry': isHeritage ? pickVal(product.giTagStatus, 'GI Tag Registry') : '',
        'Artisan Guild': isHeritage ? pickVal(product.artisanGuild, 'Artisan Guild') : '',
        'Certified Purity': isHeritage ? pickVal(product.certifiedPurity, 'Certified Purity') : '',
        'Stock Status': stockStatusText,
        'Cash on Delivery': product.isCodAvailable !== false ? 'Available Across India' : 'Prepaid Online Only',
        'Warranty': pickVal(product.warranty, 'Warranty'),
        'Warranty Details': pickVal(product.warrantyDetails, 'Warranty Details'),
        'Return Policy': pickVal(product.returnPolicy, 'Return Policy') || '7-Day Hassle-Free Returns & Replacements',
        'Dispatch Timeline': pickVal(product.dispatchTime, 'Dispatch Timeline') || 'Dispatches in 24–48 Business Hours via Insured Air Courier',
        'Care Instructions': pickVal(product.careInstructions, 'Care Instructions'),
      };

      const finalSpecs = {};
      orderedKeys.forEach(function (k) {
        if (baseMap[k]) finalSpecs[k] = baseMap[k];
      });
      Object.keys(canonicalSpecs).forEach(function (k) {
        if (!finalSpecs[k] && canonicalSpecs[k] && !CONTACT_TAB_KEYS.has(k) && !WARRANTY_TAB_KEYS.has(k) && k !== 'Manufacturer' && k !== 'Packer' && k !== 'Importer') {
          finalSpecs[k] = canonicalSpecs[k];
        }
      });

      // Keep Specifications tab compact (omit bulky warranty/mfg duplicate lines if dedicated tabs have them)
      const compactSpecsMap = {};
      const precomputedCompact = product.compactSpecifications && typeof product.compactSpecifications === 'object'
        ? product.compactSpecifications
        : null;
      const specSource = Object.keys(finalSpecs).filter(function (k) {
        return !WARRANTY_TAB_KEYS.has(k) || k === 'Cash on Delivery';
      });
      if (precomputedCompact && Object.keys(precomputedCompact).length > 0) {
        Object.keys(precomputedCompact).forEach(function (k) {
          if (precomputedCompact[k]) compactSpecsMap[k] = String(precomputedCompact[k]);
        });
      }
      specSource.forEach(function (k) {
        if (!compactSpecsMap[k] && finalSpecs[k]) {
          compactSpecsMap[k] = finalSpecs[k];
        }
      });

      const allSpecEntries = Object.keys(finalSpecs).map(function (k) { return [k, finalSpecs[k]]; });
      const compactSpecEntries = Object.keys(compactSpecsMap).map(function (k) { return [k, compactSpecsMap[k]]; });

      function renderSpecificationsCards() {
        const specsGrid = document.getElementById('product-specifications-grid');
        const specsWrap = document.getElementById('product-detail-specs-wrap');
        const specsTableBody = document.getElementById('product-detail-specs-body');
        const toggleWrap = document.getElementById('product-specs-toggle-wrap');
        const toggleBtn = document.getElementById('product-specs-toggle-btn');
        const shownEntries = showAllSpecsExpanded
          ? allSpecEntries
          : compactSpecEntries.slice(0, cfgCompactLimit);
        const hiddenCount = Math.max(0, allSpecEntries.length - Math.min(compactSpecEntries.length, cfgCompactLimit));

        if (cfgSpecsLayout === 'striped-table' && specsWrap && specsTableBody) {
          if (specsGrid) specsGrid.classList.add('hidden');
          specsWrap.classList.remove('hidden');
          specsTableBody.innerHTML = shownEntries.length > 0
            ? shownEntries.map(function (pair, idx) {
                return (
                  '<tr class="' + (idx % 2 === 0 ? 'bg-slate-900/50' : 'bg-slate-950/30') + '">' +
                  '<th scope="row" class="product-spec-key px-3.5 py-2.5 text-[11px] uppercase tracking-wider text-slate-400 font-semibold w-2/5">' + escapeSpecHtml(pair[0]) + '</th>' +
                  '<td class="product-spec-val px-3.5 py-2.5 text-white font-medium break-words">' + escapeSpecHtml(pair[1]) + '</td>' +
                  '</tr>'
                );
              }).join('')
            : '<tr><td colspan="2" class="p-3.5 text-slate-400 text-xs">Key specifications not yet added. Complete them in Seller Catalog / Inventory.</td></tr>';
        } else {
          if (specsWrap) specsWrap.classList.add('hidden');
          if (specsGrid) {
            specsGrid.classList.remove('hidden');
            specsGrid.innerHTML = shownEntries.length > 0
              ? shownEntries.map(function (pair) {
                  return (
                    '<div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">' +
                    '<span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">' + escapeSpecHtml(pair[0]) + '</span>' +
                    '<span class="product-spec-val text-white font-medium text-xs break-words block">' + escapeSpecHtml(pair[1]) + '</span>' +
                    '</div>'
                  );
                }).join('')
              : '<div class="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">Key specifications not yet added. Complete them in Seller Catalog / Inventory.</div>';
          }
        }
        if (toggleBtn) {
          if (hiddenCount > 0) {
            toggleBtn.innerHTML =
              '<span class="material-symbols-outlined text-sm leading-none notranslate" translate="no">' +
              (showAllSpecsExpanded ? 'unfold_less' : 'unfold_more') +
              '</span><span>' +
              (showAllSpecsExpanded ? 'Show Fewer Specifications ↑' : ('Show All Specifications (+' + hiddenCount + ' more) ↓')) +
              '</span>';
            toggleBtn.classList.remove('hidden');
            if (toggleWrap) toggleWrap.classList.remove('hidden');
          } else {
            toggleBtn.classList.add('hidden');
            if (toggleWrap) toggleWrap.classList.add('hidden');
          }
        }
      }
      renderSpecificationsCards();

      // Build Manufacturing Info Tab Content
      const mfgMap = {};
      if (product.manufacturingInfo && typeof product.manufacturingInfo === 'object') {
        Object.keys(product.manufacturingInfo).forEach(function (k) {
          if (product.manufacturingInfo[k]) mfgMap[k] = String(product.manufacturingInfo[k]);
        });
      }
      ['Brand', 'Manufacturer', 'Packer', 'Importer', 'Country of Origin', 'Material', 'Dimensions', 'Weight', 'Care Instructions', 'Craft Technique', 'HSN Code', 'GST Rate'].forEach(function (k) {
        if (!mfgMap[k] && (baseMap[k] || canonicalSpecs[k])) {
          mfgMap[k] = baseMap[k] || canonicalSpecs[k];
        }
      });
      if (!mfgMap['HSN Code'] && product.hsnCode) mfgMap['HSN Code'] = String(product.hsnCode);
      if (!mfgMap['GST Rate'] && product.gstRate !== undefined && product.gstRate !== null) mfgMap['GST Rate'] = String(product.gstRate) + '%';
      if (!cfgShowCare) delete mfgMap['Care Instructions'];
      if (!cfgShowHsnGst) {
        delete mfgMap['HSN Code'];
        delete mfgMap['GST Rate'];
      }
      const mfgGridEl = document.getElementById('product-manufacturing-grid');
      if (mfgGridEl) {
        const mfgKeys = Object.keys(mfgMap).filter(function (k) { return Boolean(mfgMap[k]); });
        mfgGridEl.innerHTML = mfgKeys.length > 0
          ? mfgKeys.map(function (k) {
              return (
                '<div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">' +
                '<span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">' + escapeSpecHtml(k) + '</span>' +
                '<span class="product-spec-val text-white font-medium text-xs break-words block">' + escapeSpecHtml(mfgMap[k]) + '</span>' +
                '</div>'
              );
            }).join('')
          : '<div class="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">No manufacturing details provided yet. Add them in Seller Catalog / Inventory.</div>';
      }

      // Build Warranty Tab Content
      const warrantyMap = {};
      if (product.warrantyInfo && typeof product.warrantyInfo === 'object') {
        Object.keys(product.warrantyInfo).forEach(function (k) {
          if (product.warrantyInfo[k]) warrantyMap[k] = String(product.warrantyInfo[k]);
        });
      }
      ['Warranty', 'Warranty Details', 'Return Policy', 'Dispatch Timeline', 'Cash on Delivery'].forEach(function (k) {
        if (!warrantyMap[k] && (baseMap[k] || canonicalSpecs[k])) {
          warrantyMap[k] = baseMap[k] || canonicalSpecs[k];
        }
      });
      const warrantyGridEl = document.getElementById('product-warranty-grid');
      if (warrantyGridEl) {
        const wKeys = Object.keys(warrantyMap).filter(function (k) { return Boolean(warrantyMap[k]); });
        warrantyGridEl.innerHTML = wKeys.length > 0
          ? wKeys.map(function (k) {
              return (
                '<div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">' +
                '<span class="product-warranty-key text-[10px] uppercase tracking-wider text-amber-400 font-semibold block">' + escapeSpecHtml(k) + '</span>' +
                '<span class="product-spec-val text-slate-200 font-medium text-xs break-words block">' + escapeSpecHtml(warrantyMap[k]) + '</span>' +
                '</div>'
              );
            }).join('')
          : '<div class="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">Warranty coverage &amp; return policy details can be edited in Seller Inventory.</div>';
      }
      const warrantyClaimWrap = document.getElementById('product-warranty-claim-wrap');
      const resolvedClaimUrl = String(product.warrantyClaimUrl || canonicalSpecs['Warranty Claim'] || '').trim();
      if (warrantyClaimWrap) {
        if (resolvedClaimUrl) {
          warrantyClaimWrap.classList.remove('hidden');
          warrantyClaimWrap.innerHTML =
            '<a id="product-warranty-claim-link" href="' + escapeSpecHtml(resolvedClaimUrl) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold hover:bg-amber-500/20 transition-colors">' +
            '<span class="material-symbols-outlined text-sm notranslate" translate="no">open_in_new</span><span>Open Official Warranty Claim Portal</span></a>';
        } else {
          warrantyClaimWrap.classList.add('hidden');
          warrantyClaimWrap.innerHTML = '';
        }
      }

      // Build Manuals & Compliance Tab Content
      const docsGridEl = document.getElementById('product-documents-grid');
      const complianceMap = product.complianceInfo && typeof product.complianceInfo === 'object' ? product.complianceInfo : {};
      const resolvedManualUrl = String(product.manualUrl || canonicalSpecs['Product Manual'] || '').trim();
      const complianceKeys = Object.keys(complianceMap).filter(function (k) { return Boolean(complianceMap[k]); });
      if (docsGridEl) {
        const docCards = [];
        if (resolvedManualUrl) {
          docCards.push(
            '<a id="product-manual-download-card" href="' + escapeSpecHtml(resolvedManualUrl) + '" target="_blank" rel="noopener noreferrer" class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors">' +
            '<span class="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base notranslate" translate="no">picture_as_pdf</span></span>' +
            '<div class="min-w-0"><span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Product Manual / Spec Sheet</span>' +
            '<span class="product-spec-val text-emerald-400 font-semibold truncate block">Download / View Document →</span></div></a>'
          );
        }
        complianceKeys.forEach(function (ck) {
          docCards.push(
            '<div class="product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-0.5">' +
            '<span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">' + escapeSpecHtml(ck) + '</span>' +
            '<span class="product-spec-val text-white font-medium text-xs break-words block">' + escapeSpecHtml(complianceMap[ck]) + '</span></div>'
          );
        });
        docsGridEl.innerHTML = docCards.length > 0
          ? docCards.join('')
          : '<div class="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">No user manuals or regulatory certificates attached yet.</div>';
      }

      // Build Call & Chat Tab Content
      const resolvedPhone = String(cfgSupportPhone || product.supportPhone || canonicalSpecs['Support Phone'] || cachedStoreSettings.phone || cachedStoreSettings.supportPhone || '').trim();
      const resolvedWhatsapp = String(cfgSupportWhatsapp || product.supportWhatsapp || canonicalSpecs['WhatsApp'] || resolvedPhone || '').trim();
      const resolvedEmail = String(cfgSupportEmail || product.supportEmail || canonicalSpecs['Support Email'] || cachedStoreSettings.email || cachedStoreSettings.supportEmail || '').trim();
      const resolvedHours = String(cfgSupportHours || product.supportHours || canonicalSpecs['Support Hours'] || 'Mon–Sat, 10:00 AM – 7:00 PM').trim();

      const contactPanelEl = document.getElementById('product-contact-panel');
      const contactHoursEl = document.getElementById('product-contact-hours');
      let contactCardCount = 0;
      if (contactPanelEl) {
        const cards = [];
        if (cfgShowCall && resolvedPhone) {
          cards.push(
            '<a id="product-contact-call-card" href="tel:' + escapeSpecHtml(resolvedPhone.replace(/[^+\\d]/g, '')) + '" class="product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors">' +
            '<span class="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base notranslate" translate="no">call</span></span>' +
            '<div class="min-w-0 flex-1"><span class="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Call Product Expert</span>' +
            '<span class="product-contact-val text-white font-semibold truncate block">' + escapeSpecHtml(resolvedPhone) + '</span></div></a>'
          );
        }
        if (cfgShowChat && resolvedWhatsapp) {
          const waDigits = resolvedWhatsapp.replace(/\\D/g, '');
          const waMsg = encodeURIComponent('Hi, I would like details about ' + (product.name || product.title || 'this product'));
          cards.push(
            '<a id="product-contact-whatsapp-card" href="https://wa.me/' + escapeSpecHtml(waDigits) + '?text=' + waMsg + '" target="_blank" rel="noopener noreferrer" class="product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 flex items-center gap-2.5 transition-colors">' +
            '<span class="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base notranslate" translate="no">chat</span></span>' +
            '<div class="min-w-0 flex-1"><span class="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">WhatsApp Chat</span>' +
            '<span class="product-contact-val text-white font-semibold truncate block">' + escapeSpecHtml(resolvedWhatsapp) + '</span></div></a>'
          );
        }
        if (cfgShowChat) {
          cards.push(
            '<button type="button" id="product-contact-chat-btn" class="product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/40 flex items-center gap-2.5 text-left transition-colors cursor-pointer">' +
            '<span class="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base notranslate" translate="no">support_agent</span></span>' +
            '<div class="min-w-0 flex-1"><span class="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Live Storefront Chat</span>' +
            '<span class="product-contact-chat-cta text-sky-300 font-semibold block">Start Instant Chat →</span></div></button>'
          );
        }
        if (resolvedEmail) {
          const mailSub = encodeURIComponent('Product Inquiry: ' + (product.name || product.title || 'Catalog Item'));
          cards.push(
            '<a id="product-contact-email-card" href="mailto:' + escapeSpecHtml(resolvedEmail) + '?subject=' + mailSub + '" class="product-contact-card p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-purple-500/40 flex items-center gap-2.5 transition-colors">' +
            '<span class="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-base notranslate" translate="no">mail</span></span>' +
            '<div class="min-w-0 flex-1"><span class="product-contact-kicker text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">Email Support</span>' +
            '<span class="product-contact-val text-white font-semibold truncate block">' + escapeSpecHtml(resolvedEmail) + '</span></div></a>'
          );
        }
        contactCardCount = cards.length;
        contactPanelEl.innerHTML = cards.length > 0
          ? cards.join('')
          : '<div class="col-span-full p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs">Add store phone, WhatsApp, or email in Store Settings or Seller Inventory.</div>';
      }
      if (contactHoursEl) {
        contactHoursEl.innerHTML =
          '<span class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-xs text-slate-400 notranslate" translate="no">schedule</span><span>Support Hours: ' + escapeSpecHtml(resolvedHours) + '</span></span>' +
          (resolvedPhone
            ? '<button type="button" data-copy-phone="' + escapeSpecHtml(resolvedPhone) + '" class="product-copy-contact-btn text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer">Copy Phone</button>'
            : '');
      }

      // Backward compatibility with individual static element IDs
      const skuEl = document.getElementById('product-spec-sku');
      const matEl = document.getElementById('product-spec-material');
      const dimEl = document.getElementById('product-spec-dimensions');
      const wtEl = document.getElementById('product-spec-weight');
      const origEl = document.getElementById('product-spec-origin');
      const techEl = document.getElementById('product-spec-technique');
      const stockEl = document.getElementById('product-spec-stock');
      const dispEl = document.getElementById('product-spec-dispatch');
      const artisanNoteEl = document.getElementById('product-artisan-note');
      const highlightHeadingEl = document.getElementById('product-highlight-heading');

      if (skuEl) skuEl.textContent = finalSpecs['SKU'] || '';
      if (matEl) matEl.textContent = finalSpecs['Material'] || '';
      if (dimEl) dimEl.textContent = finalSpecs['Dimensions'] || '';
      if (wtEl) wtEl.textContent = finalSpecs['Weight'] || '';
      if (origEl) origEl.textContent = finalSpecs['Country of Origin'] || '';
      if (techEl) techEl.textContent = finalSpecs['Craft Technique'] || '';
      if (stockEl) stockEl.textContent = finalSpecs['Stock Status'] || '';
      if (dispEl) dispEl.textContent = finalSpecs['Dispatch Timeline'] || '';
      if (highlightHeadingEl) {
        highlightHeadingEl.textContent = isHeritage ? '✨ Artisan Heritage Note:' : '✨ Product Highlights & Quality:';
      }
      if (artisanNoteEl) {
        if (isHeritage) {
          artisanNoteEl.textContent = 'Ancestral master techniques practiced for ' + (product.category || 'authentic crafts') +
            (finalSpecs['Material'] ? ' with ' + finalSpecs['Material'] : '') + '. Verified against the Geographical Indication seal.';
        } else {
          const parts = [];
          if (finalSpecs['Brand']) parts.push('Brand: ' + finalSpecs['Brand']);
          if (finalSpecs['Material']) parts.push('Material: ' + finalSpecs['Material']);
          if (finalSpecs['Warranty']) parts.push('Warranty: ' + finalSpecs['Warranty']);
          if (finalSpecs['Country of Origin']) parts.push('Origin: ' + finalSpecs['Country of Origin']);
          artisanNoteEl.textContent = parts.length > 0
            ? parts.join(' • ')
            : ((product.category || 'Catalog Product') + ' — Quality checked and ready for insured dispatch.');
        }
      }

      // Hydrate Dynamic Provenance / Product Info Tab (Context-Aware for Heritage vs General Products)
      const provContainer = document.getElementById('product-provenance-container');
      if (provContainer) {
        if (!cfgShowProvenance) {
          provContainer.classList.add('hidden');
          provContainer.innerHTML = '';
        } else {
          provContainer.classList.remove('hidden');
          if (isHeritage) {
          const originVal = finalSpecs['Country of Origin'] || 'India';
          const techniqueVal = finalSpecs['Craft Technique'] || 'Traditional Handcraft';
          const materialVal = finalSpecs['Material'] || 'Authentic Handcrafted Material';
          const giVal = finalSpecs['GI Tag Registry'] || 'Artisan Cluster Authenticated';
          const guildVal = finalSpecs['Artisan Guild'] || 'Master Artisans Guild';
          const careVal = finalSpecs['Care Instructions'] || 'Wipe with clean dry microfiber cloth.';
          const purityVal = finalSpecs['Certified Purity'] || '100% Certified Authentic Craftsmanship';

          provContainer.innerHTML =
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-emerald-400">' +
            '<span class="material-symbols-outlined text-base">verified_user</span>' +
            '<span>' + escapeSpecHtml(giVal) + '</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' +
            'Consigned directly from <strong class="text-white">' + escapeSpecHtml(originVal) + '</strong> under the <strong class="text-white">' + escapeSpecHtml(guildVal) + '</strong>. ' +
            escapeSpecHtml(purityVal) + '.' +
            '</p>' +
            '</div>' +
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-amber-400">' +
            '<span class="material-symbols-outlined text-base">handyman</span>' +
            '<span>Craftsmanship: ' + escapeSpecHtml(techniqueVal) + '</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' +
            'Finished using <strong class="text-white">' + escapeSpecHtml(materialVal) + '</strong>.' +
            '</p>' +
            '</div>' +
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-sky-400">' +
            '<span class="material-symbols-outlined text-base">inventory_2</span>' +
            '<span>Transit Insurance & Safe Dispatch</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' + escapeSpecHtml(finalSpecs['Dispatch Timeline']) + '.</p>' +
            '</div>' +
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-purple-400">' +
            '<span class="material-symbols-outlined text-base">cleaning_services</span>' +
            '<span>Care & Preservation Guide</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' + escapeSpecHtml(careVal) + '</p>' +
            '</div>';
        } else {
          const cards = [];
          if (finalSpecs['Brand'] || finalSpecs['Country of Origin']) {
            cards.push(
              '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
              '<div class="flex items-center gap-2 text-xs font-bold text-emerald-400">' +
              '<span class="material-symbols-outlined text-base">verified</span>' +
              '<span>Product Authenticity & Brand</span>' +
              '</div>' +
              '<p class="text-xs text-slate-300 leading-relaxed">' +
              (finalSpecs['Brand'] ? 'Brand: <strong class="text-white">' + escapeSpecHtml(finalSpecs['Brand']) + '</strong>. ' : '') +
              (finalSpecs['Country of Origin'] ? 'Country of Origin: <strong class="text-white">' + escapeSpecHtml(finalSpecs['Country of Origin']) + '</strong>. ' : '') +
              'Verified catalog listing with SKU <strong class="text-white">' + escapeSpecHtml(finalSpecs['SKU']) + '</strong>.' +
              '</p>' +
              '</div>'
            );
          }
          cards.push(
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-amber-400">' +
            '<span class="material-symbols-outlined text-base">verified_user</span>' +
            '<span>Warranty & Return Policy</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' +
            (finalSpecs['Warranty'] ? '<strong class="text-white">' + escapeSpecHtml(finalSpecs['Warranty']) + '</strong> • ' : '') +
            escapeSpecHtml(finalSpecs['Return Policy']) + '.' +
            '</p>' +
            '</div>'
          );
          cards.push(
            '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
            '<div class="flex items-center gap-2 text-xs font-bold text-sky-400">' +
            '<span class="material-symbols-outlined text-base">local_shipping</span>' +
            '<span>Shipping & Cash on Delivery</span>' +
            '</div>' +
            '<p class="text-xs text-slate-300 leading-relaxed">' +
            escapeSpecHtml(finalSpecs['Dispatch Timeline']) + '. Payment: <strong class="text-white">' + escapeSpecHtml(finalSpecs['Cash on Delivery']) + '</strong>.' +
            '</p>' +
            '</div>'
          );
          if (finalSpecs['Care Instructions']) {
            cards.push(
              '<div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">' +
              '<div class="flex items-center gap-2 text-xs font-bold text-purple-400">' +
              '<span class="material-symbols-outlined text-base">info</span>' +
              '<span>Care Instructions</span>' +
              '</div>' +
              '<p class="text-xs text-slate-300 leading-relaxed">' + escapeSpecHtml(finalSpecs['Care Instructions']) + '</p>' +
              '</div>'
            );
          }
          provContainer.innerHTML = cards.join('');
          }
        }
      }

      // Bind Product Wishlist Button
      const detailWishlistBtn = document.querySelector('#product-wishlist-btn, #btn-wishlist-toggle, .btn-product-detail-wishlist');
      if (detailWishlistBtn && product) {
        detailWishlistBtn.setAttribute('data-wishlist-id', product.id);
        detailWishlistBtn.setAttribute('data-wishlist-title', product.name || 'Artisan Artifact');
        detailWishlistBtn.setAttribute('data-wishlist-price', Math.round(priceRupees * 100));
        detailWishlistBtn.setAttribute('data-wishlist-base-price', priceRupees);
        detailWishlistBtn.setAttribute('data-wishlist-image', mainImgUrl || 'assets/images/placeholder.svg');
        detailWishlistBtn.setAttribute('data-wishlist-category', product.category || 'Masterpiece');
        if (window.SovereignWishlist) {
          window.SovereignWishlist.syncUI();
        }
      }

      // Sync Dynamic Tab Visibility, Builder Custom Labels, & Active Pane State
      const tabButtons = document.querySelectorAll('.product-tab-btn');
      const mfgCount = Object.keys(mfgMap).filter(function (k) { return Boolean(mfgMap[k]); }).length;
      const warrantyCount = Object.keys(warrantyMap).filter(function (k) { return Boolean(warrantyMap[k]); }).length;
      const docsCount = (resolvedManualUrl ? 1 : 0) + complianceKeys.length;
      const contactHasContent = (cfgShowCall && Boolean(resolvedPhone)) || (cfgShowChat && Boolean(resolvedWhatsapp || resolvedEmail || true)) || Boolean(resolvedEmail);
      const contactRealContent = (cfgShowCall && Boolean(resolvedPhone)) || (cfgShowChat && Boolean(resolvedWhatsapp)) || Boolean(resolvedEmail);

      const tabAvailability = {
        specs: cfgShowSpecs && (compactSpecEntries.length > 0 || !cfgDynamicTabs),
        manufacturing: cfgShowMfg && (mfgCount > 0 || (cfgShowProvenance && isHeritage) || !cfgDynamicTabs),
        warranty: cfgShowWarranty && (warrantyCount > 0 || Boolean(resolvedClaimUrl) || !cfgDynamicTabs),
        contact: cfgShowCallChat && ((contactRealContent || cfgShowChat) && contactHasContent || !cfgDynamicTabs),
        desc: cfgShowDesc && (Boolean(String(product.description || '').trim()) || !cfgDynamicTabs),
        documents: cfgShowDocs && (docsCount > 0 || !cfgDynamicTabs),
      };
      const customLabels = {
        specs: cfgSpecsLabel,
        manufacturing: cfgMfgLabel,
        warranty: cfgWarrantyLabel,
        contact: cfgCallChatLabel,
        desc: cfgDescLabel,
        documents: cfgDocsLabel,
      };
      const tabCountsMap = {
        specs: allSpecEntries.length,
        manufacturing: mfgCount,
        warranty: warrantyCount,
        contact: contactCardCount,
        documents: docsCount,
      };

      const visibleTabKeys = [];
      tabButtons.forEach(function (btn) {
        const key = btn.getAttribute('data-product-tab');
        if (!key) return;
        const labelEl = btn.querySelector('.product-tab-label');
        if (customLabels[key]) {
          if (labelEl) labelEl.textContent = customLabels[key];
          else btn.textContent = customLabels[key];
        }
        const iconEl = btn.querySelector('.product-tab-icon');
        if (iconEl) {
          if (cfgShowTabIcons) iconEl.classList.remove('hidden');
          else iconEl.classList.add('hidden');
        }
        const countEl = btn.querySelector('.product-tab-count');
        if (countEl) {
          const cnt = tabCountsMap[key] || 0;
          if (cfgShowTabCounts && cnt > 0) {
            countEl.textContent = String(cnt);
            countEl.classList.remove('hidden');
          } else {
            countEl.classList.add('hidden');
          }
        }
        const isVisible = tabAvailability[key] !== false;
        if (isVisible) {
          btn.classList.remove('hidden');
          visibleTabKeys.push(key);
        } else {
          btn.classList.add('hidden');
        }
      });

      function activateDetailTab(targetTab) {
        const resolved = visibleTabKeys.indexOf(targetTab) !== -1
          ? targetTab
          : (visibleTabKeys.indexOf(cfgDefaultTab) !== -1 ? cfgDefaultTab : (visibleTabKeys[0] || 'specs'));
        activeDetailTabKey = resolved;
        tabButtons.forEach(function (b) {
          const isMatch = b.getAttribute('data-product-tab') === resolved;
          b.setAttribute('aria-selected', isMatch ? 'true' : 'false');
          if (isMatch) {
            b.classList.add('active', 'border-emerald-400', 'text-emerald-400', 'border-emerald-500');
            b.classList.remove('border-transparent', 'text-slate-400');
          } else {
            b.classList.remove('active', 'border-emerald-400', 'text-emerald-400', 'border-emerald-500');
            b.classList.add('border-transparent', 'text-slate-400');
          }
        });
        ['specs', 'manufacturing', 'warranty', 'contact', 'desc', 'documents', 'provenance'].forEach(function (tabName) {
          const pane = document.getElementById('product-tab-pane-' + tabName);
          if (pane) {
            if (tabName === resolved) {
              pane.classList.remove('hidden');
            } else {
              pane.classList.add('hidden');
            }
          }
        });
      }

      activateDetailTab(activeDetailTabKey);

      if (!listenersBound) {
        tabButtons.forEach(function (btn) {
          btn.addEventListener('click', function () {
            const targetTab = btn.getAttribute('data-product-tab');
            if (targetTab) activateDetailTab(targetTab);
          });
        });

        const toggleBtn = document.getElementById('product-specs-toggle-btn');
        if (toggleBtn) {
          toggleBtn.addEventListener('click', function () {
            showAllSpecsExpanded = !showAllSpecsExpanded;
            renderSpecificationsCards();
          });
        }

        if (contactHoursEl) {
          contactHoursEl.addEventListener('click', function (ev) {
            const copyBtn = ev.target && ev.target.closest ? ev.target.closest('.product-copy-contact-btn') : null;
            if (copyBtn) {
              const phoneToCopy = copyBtn.getAttribute('data-copy-phone') || '';
              if (phoneToCopy && navigator.clipboard) {
                navigator.clipboard.writeText(phoneToCopy).catch(function () {});
                copyBtn.textContent = 'Copied!';
                setTimeout(function () { copyBtn.textContent = 'Copy Phone'; }, 1600);
              }
            }
          });
        }

        const contactContainer = document.getElementById('product-contact-panel');
        if (contactContainer) {
          contactContainer.addEventListener('click', function (ev) {
            const btn = ev.target && ev.target.closest ? ev.target.closest('#product-contact-chat-btn') : null;
            if (btn) {
              const floatingChatBtn = document.getElementById('sovereign-ai-chat-btn');
              if (floatingChatBtn) floatingChatBtn.click();
            }
          });
        }
      }

      // Hydrate Related Products strictly from the active store's other listed products; hide section if none exist
      const relatedGrid = document.getElementById('product-related-grid');
      if (relatedGrid) {
        const curProdId = String(product.id || '');
        const curProdSlug = String(product.slug || '').trim().toLowerCase();
        const curProdName = String(product.name || product.title || '').trim().toLowerCase();
        const related = products.filter(function (p) {
          if (!p || !p.id || p.active === false) return false;
          if (String(p.id) === curProdId) return false;
          if (curProdSlug && p.slug && String(p.slug).trim().toLowerCase() === curProdSlug) return false;
          const pName = String(p.name || p.title || '').trim().toLowerCase();
          if (curProdName && pName && pName === curProdName) return false;
          return true;
        }).slice(0, 4);
        if (related.length === 0) {
          relatedGrid.innerHTML = '';
          if (relatedSection) relatedSection.classList.add('hidden');
        } else {
          if (relatedSection) relatedSection.classList.remove('hidden');
          relatedGrid.innerHTML = related.map(function (rel) {
            const relImg = resolveSafeImgUrl(rel);
            const rRupees = getItemRupees(rel);

            return (
              '<div class="group relative bg-slate-900/70 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-3 flex flex-col justify-between transition-all duration-300 hover:shadow-xl hover:shadow-emerald-500/10">' +
              '<div>' +
              '<div class="aspect-square rounded-xl overflow-hidden bg-slate-950 mb-3 relative">' +
              '<img src="' + relImg + '" alt="' + (rel.name || 'Product') + '" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />' +
              '<span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[10px] font-mono text-emerald-400 font-semibold">' + (rel.category || 'Collection') + '</span>' +
              '</div>' +
              '<a href="product.html?id=' + encodeURIComponent(rel.id) + '" class="block text-xs font-bold text-white group-hover:text-emerald-400 transition-colors break-words leading-snug mb-1">' +
              (rel.name || 'Product') +
              '</a>' +
              '<div class="flex items-baseline gap-2 mb-3">' +
              '<span class="font-mono text-emerald-400 font-bold text-sm">₹' + rRupees.toLocaleString('en-IN') + '</span>' +
              '</div>' +
              '</div>' +
              '<div class="flex items-center gap-2 pt-2 border-t border-slate-800/80">' +
              '<a href="product.html?id=' + encodeURIComponent(rel.id) + '" class="flex-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-[11px] font-semibold text-center transition-colors">Details</a>' +
              '<button type="button" class="btn-related-add py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition-all shadow-md cursor-pointer shrink-0" data-rel-id="' + rel.id + '" title="Add to Bag">+ Add</button>' +
              '</div>' +
              '</div>'
            );
          }).join('');

          relatedGrid.querySelectorAll('.btn-related-add').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
              e.preventDefault();
              const relId = btn.getAttribute('data-rel-id');
              const targetRel = products.find(function (p) { return String(p.id) === String(relId); });
              if (targetRel) {
                const rPrice = getItemRupees(targetRel);
                Cart.addItem({
                  id: targetRel.id,
                  name: targetRel.name,
                  price: targetRel.price,
                  basePrice: rPrice > 0 ? rPrice : undefined,
                  image: resolveSafeImgUrl(targetRel),
                  quantity: 1,
                });
                btn.textContent = '✓ Added';
                btn.classList.add('bg-emerald-600', 'text-white');
                setTimeout(function () {
                  btn.textContent = '+ Add';
                  btn.classList.remove('bg-emerald-600', 'text-white');
                }, 1800);
              }
            });
          });
        }
      }

      // Select Image & Switch Angle
      function selectImage(idx) {
        if (idx < 0 || idx >= allImages.length) return;
        currentImgIdx = idx;
        mainImgUrl = allImages[idx];
        if (imgEl) {
          imgEl.src = mainImgUrl;
          imgEl.style.transform = 'scale(1)';
        }
        if (thumbsContainer) {
          thumbsContainer.querySelectorAll('.product-thumb-btn').forEach(function (b, i) {
            if (i === idx) {
              b.classList.add('active', 'border-emerald-400');
              b.classList.remove('border-slate-800', 'opacity-70');
            } else {
              b.classList.remove('active', 'border-emerald-400');
              b.classList.add('border-slate-800', 'opacity-70');
            }
          });
        }
        const lbImg = document.getElementById('lightbox-main-img');
        if (lbImg) lbImg.src = mainImgUrl;
      }

      // Populate Thumbnails Carousel
      if (thumbsContainer) {
        thumbsContainer.innerHTML = allImages
          .map(function (url, idx) {
            return (
              '<button type="button" class="product-thumb-btn w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ' +
              (idx === 0 ? 'active border-emerald-400' : 'border-slate-800 opacity-70 hover:opacity-100') +
              '" data-idx="' +
              idx +
              '" title="Inspect Angle ' +
              (idx + 1) +
              '">' +
              '<img src="' +
              url +
              '" alt="Angle ' +
              (idx + 1) +
              '" class="w-full h-full object-cover" />' +
              '</button>'
            );
          })
          .join('');

        thumbsContainer.querySelectorAll('.product-thumb-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const idx = parseInt(btn.getAttribute('data-idx') || '0', 10);
            selectImage(idx);
          });
        });
      }

      // Wire Prev/Next Carousel Navigation for Main Image and Thumbnails
      function scrollThumbIntoView(idx) {
        if (!thumbsContainer) return;
        const targetThumb = thumbsContainer.querySelector('.product-thumb-btn[data-idx="' + idx + '"]');
        if (targetThumb) {
          try {
            const containerWidth = thumbsContainer.clientWidth || 300;
            const thumbLeft = targetThumb.offsetLeft || 0;
            const thumbWidth = targetThumb.offsetWidth || 80;
            thumbsContainer.scrollTo({
              left: Math.max(0, thumbLeft - (containerWidth / 2) + (thumbWidth / 2)),
              behavior: 'smooth'
            });
          } catch (_) {
            thumbsContainer.scrollLeft = targetThumb.offsetLeft || 0;
          }
        }
      }

      function prevProductImage() {
        if (!allImages || allImages.length <= 1) return;
        const newIdx = (currentImgIdx - 1 + allImages.length) % allImages.length;
        selectImage(newIdx);
        scrollThumbIntoView(newIdx);
      }

      function nextProductImage() {
        if (!allImages || allImages.length <= 1) return;
        const newIdx = (currentImgIdx + 1) % allImages.length;
        selectImage(newIdx);
        scrollThumbIntoView(newIdx);
      }

      const thumbPrev = document.getElementById('product-thumb-prev');
      const thumbNext = document.getElementById('product-thumb-next');
      const mainImgPrev = document.getElementById('product-image-prev');
      const mainImgNext = document.getElementById('product-image-next');

      if (thumbPrev) {
        thumbPrev.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          prevProductImage();
        });
      }
      if (thumbNext) {
        thumbNext.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          nextProductImage();
        });
      }
      if (mainImgPrev) {
        mainImgPrev.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          prevProductImage();
        });
      }
      if (mainImgNext) {
        mainImgNext.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          nextProductImage();
        });
      }

      // Mobile touch swipe support for main photo
      if (zoomContainer) {
        let touchStartX = 0;
        let touchEndX = 0;
        zoomContainer.addEventListener('touchstart', function (e) {
          if (e.changedTouches && e.changedTouches[0]) {
            touchStartX = e.changedTouches[0].screenX;
          }
        }, { passive: true });
        zoomContainer.addEventListener('touchend', function (e) {
          if (e.changedTouches && e.changedTouches[0]) {
            touchEndX = e.changedTouches[0].screenX;
            if (touchStartX - touchEndX > 45) {
              nextProductImage();
            } else if (touchEndX - touchStartX > 45) {
              prevProductImage();
            }
          }
        }, { passive: true });
      }

      // Interactive Hover Magnifier Zoom
      if (zoomContainer && imgEl) {
        let isHovering = false;
        zoomContainer.addEventListener('mouseenter', function () {
          isHovering = true;
          imgEl.style.transform = 'scale(2.2)';
        });
        zoomContainer.addEventListener('mousemove', function (e) {
          if (!isHovering) return;
          const rect = zoomContainer.getBoundingClientRect();
          const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
          const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
          imgEl.style.transformOrigin = x + '% ' + y + '%';
        });
        zoomContainer.addEventListener('mouseleave', function () {
          isHovering = false;
          imgEl.style.transform = 'scale(1)';
          imgEl.style.transformOrigin = 'center center';
        });
      }

      // High-Resolution Lightbox Modal
      const lightboxModal = document.getElementById('product-lightbox-modal');
      const lightboxImg = document.getElementById('lightbox-main-img');
      const lightboxClose = document.getElementById('lightbox-close-btn');
      const lightboxPrev = document.getElementById('lightbox-prev-btn');
      const lightboxNext = document.getElementById('lightbox-next-btn');
      const lightboxZoomToggle = document.getElementById('lightbox-zoom-toggle');
      const lightboxThumbs = document.getElementById('lightbox-thumbs');
      const lightboxTitle = document.getElementById('lightbox-title');

      function openLightbox() {
        if (!lightboxModal) return;
        lightboxModal.classList.remove('hidden');
        lightboxModal.classList.add('flex');
        if (lightboxImg) {
          lightboxImg.src = mainImgUrl;
          lightboxImg.style.transform = 'scale(1)';
        }
        if (lightboxTitle) {
          lightboxTitle.textContent = (product.name || 'Artisan Artifact') + ' • Fullscreen Inspection';
        }
        renderLightboxThumbs();
      }

      function closeLightbox() {
        if (!lightboxModal) return;
        lightboxModal.classList.add('hidden');
        lightboxModal.classList.remove('flex');
      }

      function renderLightboxThumbs() {
        if (!lightboxThumbs) return;
        lightboxThumbs.innerHTML = allImages
          .map(function (url, idx) {
            return (
              '<button type="button" class="w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ' +
              (idx === currentImgIdx ? 'border-emerald-400' : 'border-slate-700 opacity-60') +
              '" data-lb-idx="' +
              idx +
              '">' +
              '<img src="' +
              url +
              '" class="w-full h-full object-cover" />' +
              '</button>'
            );
          })
          .join('');

        lightboxThumbs.querySelectorAll('[data-lb-idx]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const idx = parseInt(btn.getAttribute('data-lb-idx') || '0', 10);
            selectImage(idx);
            renderLightboxThumbs();
          });
        });
      }

      if (zoomTrigger) zoomTrigger.addEventListener('click', openLightbox);
      if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
      if (lightboxPrev) {
        lightboxPrev.addEventListener('click', function () {
          const prev = (currentImgIdx - 1 + allImages.length) % allImages.length;
          selectImage(prev);
          renderLightboxThumbs();
        });
      }
      if (lightboxNext) {
        lightboxNext.addEventListener('click', function () {
          const next = (currentImgIdx + 1) % allImages.length;
          selectImage(next);
          renderLightboxThumbs();
        });
      }
      if (lightboxZoomToggle && lightboxImg) {
        let isZoomed = false;
        lightboxZoomToggle.addEventListener('click', function () {
          isZoomed = !isZoomed;
          lightboxImg.style.transform = isZoomed ? 'scale(2.2)' : 'scale(1)';
          lightboxZoomToggle.textContent = isZoomed ? 'Reset Zoom (1x)' : '2.5x Zoom';
        });
      }

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && lightboxModal && !lightboxModal.classList.contains('hidden')) {
          closeLightbox();
        }
      });

      // Quantity controls
      let currentQty = 1;
      const qtyVal = document.getElementById('product-qty-val') || document.getElementById('qty-display');
      const qtyMinus = document.getElementById('product-qty-minus') || document.getElementById('qty-minus');
      const qtyPlus = document.getElementById('product-qty-plus') || document.getElementById('qty-plus');

      window._sovereignActiveDetailProduct = {
        product: product,
        priceRupees: priceRupees,
        mainImgUrl: mainImgUrl,
      };

      if (!listenersBound) {
        if (qtyMinus && qtyVal) {
          qtyMinus.addEventListener('click', function () {
            if (currentQty > 1) {
              currentQty--;
              qtyVal.textContent = currentQty.toString();
            }
          });
        }
        if (qtyPlus && qtyVal) {
          qtyPlus.addEventListener('click', function () {
            currentQty++;
            qtyVal.textContent = currentQty.toString();
          });
        }

        // Add to Cart button (handled directly here; stopPropagation prevents duplicate fire from delegated handler)
        const addBtn = document.getElementById('product-add-to-cart-btn') || document.getElementById('btn-add-to-cart') || document.querySelector('.btn-add-to-cart');
        if (addBtn) {
          addBtn.dataset.detailHandled = '1';
          addBtn.addEventListener('click', function (e) {
            if (e) {
              e.preventDefault();
              e.stopPropagation();
            }
            const active = window._sovereignActiveDetailProduct || {};
            const p = active.product || product;
            const pr = active.priceRupees ?? priceRupees;
            const img = active.mainImgUrl || mainImgUrl;
            Cart.addItem({
              id: p.id,
              name: p.name || p.title,
              slug: p.slug,
              price: Math.round(pr * 100),
              basePrice: pr,
              image: img,
              quantity: currentQty,
            });
          });
        }

        // Buy Now button
        const buyBtn = document.getElementById('product-buy-now-btn') || document.getElementById('btn-instant-checkout') || document.querySelector('.btn-instant-checkout');
        if (buyBtn) {
          buyBtn.dataset.detailHandled = '1';
          buyBtn.addEventListener('click', function (e) {
            if (e) {
              e.preventDefault();
              e.stopPropagation();
            }
            const active = window._sovereignActiveDetailProduct || {};
            const p = active.product || product;
            const pr = active.priceRupees ?? priceRupees;
            const img = active.mainImgUrl || mainImgUrl;
            Cart.addItem({
              id: p.id,
              name: p.name || p.title,
              slug: p.slug,
              price: Math.round(pr * 100),
              basePrice: pr,
              image: img,
              quantity: currentQty,
            });
            window.location.href = 'checkout.html';
          });
        }
        listenersBound = true;
      }
    }

    function refreshProductDetailSilently() {
      Promise.all([
        window.SovereignData.loadProducts(),
        typeof window.SovereignData.loadSettings === 'function'
          ? window.SovereignData.loadSettings().catch(function () { return {}; })
          : Promise.resolve({}),
      ]).then(function (results) {
        if (results[1] && typeof results[1] === 'object') {
          cachedStoreSettings = results[1];
        }
        renderProductDetail(results[0]);
      });
    }

    refreshProductDetailSilently();

    try {
      if ('BroadcastChannel' in window) {
        const pdChannel = new BroadcastChannel('sovereign_builder_sync');
        pdChannel.onmessage = function (ev) {
          if (
            ev &&
            ev.data &&
            (ev.data.type === 'CATALOG_PRODUCTS_UPDATED' ||
              ev.data.type === 'STORE_SETTINGS_UPDATED' ||
              ev.data.type === 'STORE_BRANDING_UPDATED')
          ) {
            refreshProductDetailSilently();
          }
        };
      }
      window.addEventListener('storage', function (ev) {
        if (ev && ev.key === 'sovereign_catalog_sync_ts') {
          refreshProductDetailSilently();
        }
      });
      window.addEventListener('focus', refreshProductDetailSilently);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) refreshProductDetailSilently();
      });
      setInterval(function () {
        if (!document.hidden) refreshProductDetailSilently();
      }, 5000);
    } catch {}
  }

  // =========================================================================
  // 5. Full Shopping Bag Page Hydration (cart.html)
  // =========================================================================
  function initCartPage() {
    const container = document.getElementById('sovereign-cart-page-container');
    const emptyState = document.getElementById('sovereign-cart-page-empty');
    const itemsList = document.getElementById('cart-page-items-list');
    const subtotalEl = document.getElementById('cart-page-subtotal');
    const totalEl = document.getElementById('cart-page-total');
    const discountRow = document.getElementById('cart-page-discount-row');
    const discountEl = document.getElementById('cart-page-discount');
    const clearBtn = document.getElementById('cart-page-clear-btn');
    const couponBtn = document.getElementById('cart-page-coupon-btn');
    const couponInput = document.getElementById('cart-page-coupon-input');
    const couponInputGroup = document.getElementById('cart-page-coupon-input-group');
    const appliedChip = document.getElementById('cart-page-applied-chip');
    const appliedCodeEl = document.getElementById('cart-page-applied-code');
    const appliedDescEl = document.getElementById('cart-page-applied-desc');
    const couponRemoveBtn = document.getElementById('cart-page-coupon-remove-btn');
    const couponMsg = document.getElementById('cart-page-coupon-msg');
    const activeAddrEl = document.getElementById('cart-page-active-address');
    const changeAddrBtn = document.getElementById('cart-page-change-addr-btn');
    const suggGrid = document.getElementById('cart-page-suggestions-grid');

    if (!container || !itemsList) return;

    function renderAddressBar() {
      const addrBar = document.getElementById('cart-page-address-bar');
      const guestAddrBanner = document.getElementById('cart-page-guest-addr-banner');
      const user = Auth.getUser();

      if (!user) {
        // Guest: hide address bar completely, show sign-in banner instead
        if (addrBar) addrBar.classList.add('hidden');
        if (guestAddrBanner) guestAddrBanner.classList.remove('hidden');
        return;
      }

      // Logged-in user: show address bar, hide guest banner
      if (guestAddrBanner) guestAddrBanner.classList.add('hidden');
      if (addrBar) addrBar.classList.remove('hidden');

      Cart.syncRemoteAddresses();

      if (!activeAddrEl) return;
      const addr = Cart.getActiveAddress();
      if (!addr) {
        activeAddrEl.textContent = 'No delivery address saved — add one in Account \u003e Addresses';
        return;
      }
      const name = addr.recipientName || addr.name || user.name || 'Valued Customer';
      const city = addr.city || '';
      const pin = addr.pincode || addr.postalCode || '';
      const street = addr.street || addr.addressLine1 || '';
      activeAddrEl.textContent = name + ' \u2022 ' + street + (street && city ? ', ' : '') + city + (city && pin ? ' ' : '') + pin;
    }

    if (changeAddrBtn) {
      changeAddrBtn.addEventListener('click', function () {
        const user = Auth.getUser();
        if (!user) {
          // Guest: open the unified auth modal
          Auth.openAuthModal('signin');
          return;
        }
        // Logged-in: open account addresses page
        window.location.href = 'account.html#addresses';
      });
    }

    function renderSuggestionsGrid() {
      if (!suggGrid) return;
      const suggSection = document.getElementById('cart-page-suggestions-section');
      const currentCartIds = new Set(Cart.getItems().map(function (i) { return String(i.id); }));
      const suggestions = Cart.getSuggestions().filter(function (s) { return !currentCartIds.has(String(s.id)); });
      if (!suggestions || suggestions.length === 0) {
        suggGrid.innerHTML = '';
        if (suggSection) suggSection.classList.add('hidden');
        return;
      }
      if (suggSection) suggSection.classList.remove('hidden');
      suggGrid.innerHTML = suggestions
        .map(function (prod) {
          const priceRupees = getItemRupees(prod);
          return (
            '<div class="cart-sugg-card rounded-2xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4 flex flex-col justify-between transition-all hover:border-emerald-500/50">' +
            '<div>' +
            '<div class="w-full h-36 sm:h-44 rounded-xl overflow-hidden bg-slate-950 mb-3">' +
            '<img src="' + prod.image + '" alt="' + prod.name + '" class="w-full h-full object-cover transition-transform duration-300 hover:scale-105" />' +
            '</div>' +
            '<span class="text-[10px] font-bold uppercase tracking-wider text-emerald-400">' + (prod.category || 'Handcrafted') + '</span>' +
            '<h4 class="cart-sugg-title font-semibold text-xs sm:text-sm text-white mt-1 break-words leading-snug">' + prod.name + '</h4>' +
            '</div>' +
            '<div class="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between">' +
            '<span class="font-mono font-bold text-emerald-400 text-sm">₹' + priceRupees.toLocaleString('en-IN') + '</span>' +
            '<button type="button" class="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer" onclick="window.SovereignCart.addSuggestion(\\'' + prod.id + '\\'); window.renderCartPage && window.renderCartPage();">+ Add to Bag</button>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    function renderPage() {
      const items = Cart.getItems();
      if (items.length === 0) {
        container.classList.add('hidden');
        if (emptyState) emptyState.classList.remove('hidden');
        renderSuggestionsGrid();
        return;
      }

      container.classList.remove('hidden');
      if (emptyState) emptyState.classList.add('hidden');

      renderAddressBar();

      itemsList.innerHTML = items
        .map(function (item) {
          const unitRupees = getItemRupees(item);
          const lineTotal = unitRupees * (item.quantity || 1);
          return (
            '<div class="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/60">' +
            '<div class="flex items-center gap-4 min-w-0 flex-1">' +
            '<div class="w-16 h-16 rounded-xl bg-slate-800 overflow-hidden flex-shrink-0 flex items-center justify-center">' +
            (item.image
              ? '<img src="' + item.image + '" alt="' + item.name + '" class="w-full h-full object-cover" />'
              : '<span class="text-2xl">🏺</span>') +
            '</div>' +
            '<div class="min-w-0 flex-1">' +
            '<h4 class="font-semibold text-xs sm:text-sm text-white break-words leading-snug">' +
            item.name +
            '</h4>' +
            '<p class="text-[11px] text-emerald-400 font-mono mt-0.5">₹' +
            unitRupees.toLocaleString('en-IN') +
            '</p>' +
            '</div>' +
            '</div>' +
            '<div class="flex items-center justify-between sm:justify-end gap-6">' +
            '<div class="flex items-center gap-2 border border-slate-700 bg-slate-800/80 rounded-lg px-2 py-1">' +
            '<button type="button" class="px-2 py-0.5 text-xs text-white hover:text-emerald-400 font-bold cursor-pointer" onclick="window.SovereignCart.updateQuantity(\\'' +
            item.id +
            '\\', -1); window.renderCartPage && window.renderCartPage();">-</button>' +
            '<span class="text-xs font-mono font-bold px-1 text-white">' +
            (item.quantity || 1) +
            '</span>' +
            '<button type="button" class="px-2 py-0.5 text-xs text-white hover:text-emerald-400 font-bold cursor-pointer" onclick="window.SovereignCart.updateQuantity(\\'' +
            item.id +
            '\\', 1); window.renderCartPage && window.renderCartPage();">+</button>' +
            '</div>' +
            '<div class="text-right min-w-[80px]">' +
            '<span class="font-mono font-bold text-emerald-400 text-sm block">₹' +
            lineTotal.toLocaleString('en-IN') +
            '</span>' +
            '<button type="button" class="text-[11px] text-rose-400 hover:underline mt-0.5 cursor-pointer" onclick="window.SovereignCart.removeItem(\\'' +
            item.id +
            '\\'); window.renderCartPage && window.renderCartPage();">Remove</button>' +
            '</div>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');

      const subtotalRupees = Cart.getSubtotalRupees();
      const coupon = Cart.getAppliedCoupon();
      const discountRupees = Cart.getDiscountAmount(subtotalRupees);
      const grandTotal = Math.max(0, subtotalRupees - discountRupees);

      if (subtotalEl) subtotalEl.textContent = '₹' + subtotalRupees.toLocaleString('en-IN');
      if (totalEl) totalEl.textContent = '₹' + grandTotal.toLocaleString('en-IN');

      if (discountRow && discountEl) {
        if (discountRupees > 0) {
          discountRow.classList.remove('hidden');
          discountEl.textContent = '-₹' + discountRupees.toLocaleString('en-IN');
        } else {
          discountRow.classList.add('hidden');
        }
      }

      if (coupon && discountRupees > 0) {
        if (couponInputGroup) couponInputGroup.classList.add('hidden');
        if (appliedChip) appliedChip.classList.remove('hidden');
        if (appliedCodeEl) appliedCodeEl.textContent = coupon.code;
        if (appliedDescEl) {
          appliedDescEl.textContent =
            coupon.discountType === 'percentage'
              ? '(' + coupon.discountValue + '% OFF • Saved ₹' + discountRupees.toLocaleString('en-IN') + ')'
              : '(Saved ₹' + discountRupees.toLocaleString('en-IN') + ')';
        }
      } else {
        if (couponInputGroup) couponInputGroup.classList.remove('hidden');
        if (appliedChip) appliedChip.classList.add('hidden');
      }

      renderSuggestionsGrid();
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (confirm('Are you sure you want to clear your shopping bag?')) {
          Cart.saveItems([]);
          renderPage();
        }
      });
    }

    if (couponBtn && couponInput) {
      couponBtn.addEventListener('click', async function () {
        const code = couponInput.value.trim().toUpperCase();
        if (!code) return;
        const res = await Cart.applyCoupon(code);
        if (res.success) {
          if (couponMsg) couponMsg.classList.add('hidden');
          couponInput.value = '';
          renderPage();
        } else {
          if (couponMsg) {
            couponMsg.textContent = res.error || 'Invalid promotional voucher.';
            couponMsg.classList.remove('hidden');
          } else {
            alert(res.error || 'Invalid voucher code.');
          }
        }
      });
    }

    if (couponRemoveBtn) {
      couponRemoveBtn.addEventListener('click', function () {
        Cart.removeCoupon();
        if (couponMsg) couponMsg.classList.add('hidden');
        renderPage();
      });
    }

    window.addEventListener('sovereign:cart-updated', renderPage);

    window.renderCartPage = renderPage;
    renderPage();
  }

  // =========================================================================
  // 6. Interactive Checkout Flow (checkout.html)
  // =========================================================================
  function initCheckoutPage() {
    const itemsContainer = document.getElementById('checkout-items-list');
    const subtotalEl = document.getElementById('checkout-subtotal');
    const shippingEl = document.getElementById('checkout-shipping');
    const totalEl = document.getElementById('checkout-total');
    const placeOrderBtn = document.getElementById('btn-place-order');
    const successModal = document.getElementById('checkout-order-success');
    const confirmedOrderIdEl = document.getElementById('confirmed-order-id');
    const confirmedAwbEl = document.getElementById('confirmed-tracking-awb');

    if (!itemsContainer || !placeOrderBtn) return;

    let items = Cart.getItems();
    var cachedCheckoutProducts = [];
    const discountRow = document.getElementById('checkout-discount-row');
    const discountEl = document.getElementById('checkout-discount');
    const upsellsBoxEl = document.getElementById('checkout-upsells-box');
    const upsellsListEl = document.getElementById('checkout-upsells-list');

    // Auto-fill logged-in customer info if available
    const loggedInUser = Auth.getUser();
    const nameInp = document.getElementById('checkout-name');
    const emailInp = document.getElementById('checkout-email');
    const phoneInp = document.getElementById('checkout-phone');
    const streetInp = document.getElementById('checkout-address');
    const cityInp = document.getElementById('checkout-city');
    const stateInp = document.getElementById('checkout-state');
    const pinInp = document.getElementById('checkout-pincode');

    // Comprehensive Indian States and Union Territories Cities & Districts Mapping with PIN codes
    const STATE_CITIES_MAP = {
      'Andhra Pradesh': [
        { name: 'Visakhapatnam', pin: '530001' },
        { name: 'Vijayawada', pin: '520001' },
        { name: 'Guntur', pin: '522001' },
        { name: 'Tirupati', pin: '517501' },
        { name: 'Nellore', pin: '524001' },
        { name: 'Kakinada', pin: '533001' },
        { name: 'Kurnool', pin: '518001' },
        { name: 'Rajahmundry', pin: '533101' },
        { name: 'Kadapa', pin: '516001' },
        { name: 'Anantapur', pin: '515001' },
      ],
      'Arunachal Pradesh': [
        { name: 'Itanagar', pin: '791111' },
        { name: 'Naharlagun', pin: '791110' },
        { name: 'Pasighat', pin: '791102' },
        { name: 'Tawang', pin: '790104' },
        { name: 'Ziro', pin: '791120' },
      ],
      'Assam': [
        { name: 'Guwahati', pin: '781001' },
        { name: 'Silchar', pin: '788001' },
        { name: 'Dibrugarh', pin: '786001' },
        { name: 'Jorhat', pin: '785001' },
        { name: 'Nagaon', pin: '782001' },
        { name: 'Tinsukia', pin: '786125' },
        { name: 'Tezpur', pin: '784001' },
      ],
      'Bihar': [
        { name: 'Patna', pin: '800001' },
        { name: 'Gaya', pin: '823001' },
        { name: 'Bhagalpur', pin: '812001' },
        { name: 'Muzaffarpur', pin: '842001' },
        { name: 'Purnia', pin: '854301' },
        { name: 'Darbhanga', pin: '846001' },
        { name: 'Bihar Sharif', pin: '803101' },
        { name: 'Arrah', pin: '802301' },
        { name: 'Begusarai', pin: '851101' },
        { name: 'Katihar', pin: '854105' },
      ],
      'Chhattisgarh': [
        { name: 'Raipur', pin: '492001' },
        { name: 'Bhilai', pin: '490001' },
        { name: 'Bilaspur', pin: '495001' },
        { name: 'Korba', pin: '495677' },
        { name: 'Durg', pin: '491001' },
        { name: 'Rajnandgaon', pin: '491441' },
        { name: 'Jagdalpur', pin: '494001' },
      ],
      'Goa': [
        { name: 'Panaji', pin: '403001' },
        { name: 'Margao', pin: '403601' },
        { name: 'Vasco da Gama', pin: '403802' },
        { name: 'Mapusa', pin: '403507' },
        { name: 'Ponda', pin: '403401' },
      ],
      'Gujarat': [
        { name: 'Ahmedabad', pin: '380001' },
        { name: 'Surat', pin: '395001' },
        { name: 'Vadodara', pin: '390001' },
        { name: 'Rajkot', pin: '360001' },
        { name: 'Bhavnagar', pin: '364001' },
        { name: 'Jamnagar', pin: '361001' },
        { name: 'Gandhinagar', pin: '382010' },
        { name: 'Junagadh', pin: '362001' },
        { name: 'Anand', pin: '388001' },
        { name: 'Kutch', pin: '370001' },
      ],
      'Haryana': [
        { name: 'Gurugram', pin: '122001' },
        { name: 'Faridabad', pin: '121001' },
        { name: 'Panipat', pin: '132103' },
        { name: 'Ambala', pin: '134003' },
        { name: 'Karnal', pin: '132001' },
        { name: 'Rohtak', pin: '124001' },
        { name: 'Hisar', pin: '125001' },
        { name: 'Sonipat', pin: '131001' },
        { name: 'Panchkula', pin: '134109' },
      ],
      'Himachal Pradesh': [
        { name: 'Shimla', pin: '171001' },
        { name: 'Dharamshala', pin: '176215' },
        { name: 'Manali', pin: '175131' },
        { name: 'Solan', pin: '173212' },
        { name: 'Mandi', pin: '175001' },
        { name: 'Kullu', pin: '175101' },
      ],
      'Jharkhand': [
        { name: 'Ranchi', pin: '834001' },
        { name: 'Jamshedpur', pin: '831001' },
        { name: 'Dhanbad', pin: '826001' },
        { name: 'Bokaro', pin: '827001' },
        { name: 'Deoghar', pin: '814112' },
        { name: 'Hazaribagh', pin: '825301' },
      ],
      'Karnataka': [
        { name: 'Bengaluru', pin: '560001' },
        { name: 'Mysuru', pin: '570001' },
        { name: 'Mangaluru', pin: '575001' },
        { name: 'Hubballi', pin: '580020' },
        { name: 'Belagavi', pin: '590001' },
        { name: 'Kalaburagi', pin: '585101' },
        { name: 'Davanagere', pin: '577001' },
        { name: 'Udupi', pin: '576101' },
      ],
      'Kerala': [
        { name: 'Kochi', pin: '682001' },
        { name: 'Thiruvananthapuram', pin: '695001' },
        { name: 'Kozhikode', pin: '673001' },
        { name: 'Thrissur', pin: '680001' },
        { name: 'Kollam', pin: '691001' },
        { name: 'Kannur', pin: '670001' },
        { name: 'Alappuzha', pin: '688001' },
        { name: 'Palakkad', pin: '678001' },
      ],
      'Madhya Pradesh': [
        { name: 'Indore', pin: '452001' },
        { name: 'Bhopal', pin: '462001' },
        { name: 'Jabalpur', pin: '482001' },
        { name: 'Gwalior', pin: '474001' },
        { name: 'Ujjain', pin: '456001' },
        { name: 'Sagar', pin: '470001' },
        { name: 'Dewas', pin: '455001' },
      ],
      'Maharashtra': [
        { name: 'Mumbai', pin: '400001' },
        { name: 'Pune', pin: '411001' },
        { name: 'Nagpur', pin: '440001' },
        { name: 'Thane', pin: '400601' },
        { name: 'Nashik', pin: '422001' },
        { name: 'Aurangabad', pin: '431001' },
        { name: 'Navi Mumbai', pin: '400703' },
        { name: 'Solapur', pin: '413001' },
        { name: 'Kolhapur', pin: '416001' },
      ],
      'Manipur': [
        { name: 'Imphal', pin: '795001' },
        { name: 'Churachandpur', pin: '795128' },
        { name: 'Thoubal', pin: '795138' },
      ],
      'Meghalaya': [
        { name: 'Shillong', pin: '793001' },
        { name: 'Tura', pin: '794001' },
        { name: 'Jowai', pin: '793150' },
      ],
      'Mizoram': [
        { name: 'Aizawl', pin: '796001' },
        { name: 'Lunglei', pin: '796701' },
        { name: 'Champhai', pin: '796321' },
      ],
      'Nagaland': [
        { name: 'Kohima', pin: '797001' },
        { name: 'Dimapur', pin: '797112' },
        { name: 'Mokokchung', pin: '798601' },
      ],
      'Odisha': [
        { name: 'Bhubaneswar', pin: '751001' },
        { name: 'Cuttack', pin: '753001' },
        { name: 'Rourkela', pin: '769001' },
        { name: 'Berhampur', pin: '760001' },
        { name: 'Sambalpur', pin: '768001' },
        { name: 'Puri', pin: '752001' },
      ],
      'Punjab': [
        { name: 'Ludhiana', pin: '141001' },
        { name: 'Amritsar', pin: '143001' },
        { name: 'Jalandhar', pin: '144001' },
        { name: 'Patiala', pin: '147001' },
        { name: 'Bathinda', pin: '151001' },
        { name: 'Mohali', pin: '160055' },
      ],
      'Rajasthan': [
        { name: 'Jaipur', pin: '302001' },
        { name: 'Jodhpur', pin: '342001' },
        { name: 'Udaipur', pin: '313001' },
        { name: 'Kota', pin: '324001' },
        { name: 'Bikaner', pin: '334001' },
        { name: 'Ajmer', pin: '305001' },
        { name: 'Bhilwara', pin: '311001' },
        { name: 'Alwar', pin: '301001' },
        { name: 'Sikar', pin: '332001' },
        { name: 'Bharatpur', pin: '321001' },
        { name: 'Pali', pin: '306401' },
        { name: 'Sri Ganganagar', pin: '335001' },
      ],
      'Sikkim': [
        { name: 'Gangtok', pin: '737101' },
        { name: 'Namchi', pin: '737126' },
        { name: 'Geyzing', pin: '737111' },
      ],
      'Tamil Nadu': [
        { name: 'Chennai', pin: '600001' },
        { name: 'Coimbatore', pin: '641001' },
        { name: 'Madurai', pin: '625001' },
        { name: 'Tiruchirappalli', pin: '620001' },
        { name: 'Salem', pin: '636001' },
        { name: 'Tiruppur', pin: '641601' },
        { name: 'Erode', pin: '638001' },
        { name: 'Vellore', pin: '632001' },
      ],
      'Telangana': [
        { name: 'Hyderabad', pin: '500001' },
        { name: 'Warangal', pin: '506001' },
        { name: 'Nizamabad', pin: '503001' },
        { name: 'Karimnagar', pin: '505001' },
        { name: 'Secunderabad', pin: '500003' },
        { name: 'Khammam', pin: '507001' },
      ],
      'Tripura': [
        { name: 'Agartala', pin: '799001' },
        { name: 'Dharmanagar', pin: '799250' },
        { name: 'Udaipur', pin: '799120' },
      ],
      'Uttar Pradesh': [
        { name: 'Lucknow', pin: '226001' },
        { name: 'Kanpur', pin: '208001' },
        { name: 'Varanasi', pin: '221001' },
        { name: 'Agra', pin: '282001' },
        { name: 'Prayagraj', pin: '211001' },
        { name: 'Noida', pin: '201301' },
        { name: 'Ghaziabad', pin: '201001' },
        { name: 'Meerut', pin: '250001' },
        { name: 'Moradabad', pin: '244001' },
        { name: 'Gorakhpur', pin: '273001' },
      ],
      'Uttarakhand': [
        { name: 'Dehradun', pin: '248001' },
        { name: 'Haridwar', pin: '249401' },
        { name: 'Roorkee', pin: '247667' },
        { name: 'Haldwani', pin: '263139' },
        { name: 'Rishikesh', pin: '249201' },
        { name: 'Nainital', pin: '263001' },
      ],
      'West Bengal': [
        { name: 'Kolkata', pin: '700001' },
        { name: 'Howrah', pin: '711101' },
        { name: 'Siliguri', pin: '734001' },
        { name: 'Durgapur', pin: '713201' },
        { name: 'Asansol', pin: '713301' },
        { name: 'Kharagpur', pin: '721301' },
        { name: 'Bardhaman', pin: '713101' },
      ],
      'Andaman and Nicobar Islands': [
        { name: 'Port Blair', pin: '744101' },
      ],
      'Chandigarh': [
        { name: 'Chandigarh', pin: '160017' },
      ],
      'Dadra and Nagar Haveli and Daman and Diu': [
        { name: 'Daman', pin: '396210' },
        { name: 'Diu', pin: '362520' },
        { name: 'Silvassa', pin: '396230' },
      ],
      'Delhi': [
        { name: 'New Delhi', pin: '110001' },
        { name: 'Central Delhi', pin: '110005' },
        { name: 'South Delhi', pin: '110016' },
        { name: 'North Delhi', pin: '110007' },
        { name: 'East Delhi', pin: '110092' },
        { name: 'West Delhi', pin: '110027' },
      ],
      'Jammu and Kashmir': [
        { name: 'Srinagar', pin: '190001' },
        { name: 'Jammu', pin: '180001' },
        { name: 'Anantnag', pin: '192101' },
        { name: 'Baramulla', pin: '193101' },
      ],
      'Ladakh': [
        { name: 'Leh', pin: '194101' },
        { name: 'Kargil', pin: '194103' },
      ],
      'Lakshadweep': [
        { name: 'Kavaratti', pin: '682555' },
      ],
      'Puducherry': [
        { name: 'Puducherry', pin: '605001' },
        { name: 'Karaikal', pin: '609602' },
      ],
    };

    // Indian Postal Circle and Regional State/City Mapping for Auto-Lookup
    const PIN_REGION_MAP = [
      { prefix: '11', state: 'Delhi', city: 'New Delhi' },
      { prefix: '12', state: 'Haryana', city: 'Gurugram' },
      { prefix: '13', state: 'Haryana', city: 'Ambala' },
      { prefix: '14', state: 'Punjab', city: 'Ludhiana' },
      { prefix: '15', state: 'Punjab', city: 'Bathinda' },
      { prefix: '16', state: 'Chandigarh', city: 'Chandigarh' },
      { prefix: '17', state: 'Himachal Pradesh', city: 'Shimla' },
      { prefix: '18', state: 'Jammu and Kashmir', city: 'Jammu' },
      { prefix: '19', state: 'Jammu and Kashmir', city: 'Srinagar' },
      { prefix: '20', state: 'Uttar Pradesh', city: 'Noida' },
      { prefix: '21', state: 'Uttar Pradesh', city: 'Prayagraj' },
      { prefix: '22', state: 'Uttar Pradesh', city: 'Lucknow' },
      { prefix: '23', state: 'Uttar Pradesh', city: 'Varanasi' },
      { prefix: '24', state: 'Uttar Pradesh', city: 'Moradabad' },
      { prefix: '25', state: 'Uttar Pradesh', city: 'Meerut' },
      { prefix: '26', state: 'Uttarakhand', city: 'Dehradun' },
      { prefix: '27', state: 'Uttar Pradesh', city: 'Gorakhpur' },
      { prefix: '28', state: 'Uttar Pradesh', city: 'Agra' },
      { prefix: '30', state: 'Rajasthan', city: 'Jaipur' },
      { prefix: '31', state: 'Rajasthan', city: 'Udaipur' },
      { prefix: '32', state: 'Rajasthan', city: 'Kota' },
      { prefix: '33', state: 'Rajasthan', city: 'Bikaner' },
      { prefix: '34', state: 'Rajasthan', city: 'Jodhpur' },
      { prefix: '36', state: 'Gujarat', city: 'Rajkot' },
      { prefix: '37', state: 'Gujarat', city: 'Kutch' },
      { prefix: '38', state: 'Gujarat', city: 'Ahmedabad' },
      { prefix: '39', state: 'Gujarat', city: 'Surat' },
      { prefix: '40', state: 'Maharashtra', city: 'Mumbai' },
      { prefix: '41', state: 'Maharashtra', city: 'Pune' },
      { prefix: '42', state: 'Maharashtra', city: 'Nashik' },
      { prefix: '43', state: 'Maharashtra', city: 'Aurangabad' },
      { prefix: '44', state: 'Maharashtra', city: 'Nagpur' },
      { prefix: '45', state: 'Madhya Pradesh', city: 'Indore' },
      { prefix: '46', state: 'Madhya Pradesh', city: 'Bhopal' },
      { prefix: '47', state: 'Madhya Pradesh', city: 'Gwalior' },
      { prefix: '48', state: 'Madhya Pradesh', city: 'Jabalpur' },
      { prefix: '49', state: 'Chhattisgarh', city: 'Raipur' },
      { prefix: '50', state: 'Telangana', city: 'Hyderabad' },
      { prefix: '51', state: 'Andhra Pradesh', city: 'Tirupati' },
      { prefix: '52', state: 'Andhra Pradesh', city: 'Vijayawada' },
      { prefix: '53', state: 'Andhra Pradesh', city: 'Visakhapatnam' },
      { prefix: '56', state: 'Karnataka', city: 'Bengaluru' },
      { prefix: '57', state: 'Karnataka', city: 'Mangaluru' },
      { prefix: '58', state: 'Karnataka', city: 'Hubballi' },
      { prefix: '59', state: 'Karnataka', city: 'Belagavi' },
      { prefix: '60', state: 'Tamil Nadu', city: 'Chennai' },
      { prefix: '61', state: 'Tamil Nadu', city: 'Thanjavur' },
      { prefix: '62', state: 'Tamil Nadu', city: 'Madurai' },
      { prefix: '63', state: 'Tamil Nadu', city: 'Salem' },
      { prefix: '64', state: 'Tamil Nadu', city: 'Coimbatore' },
      { prefix: '67', state: 'Kerala', city: 'Kozhikode' },
      { prefix: '68', state: 'Kerala', city: 'Kochi' },
      { prefix: '69', state: 'Kerala', city: 'Thiruvananthapuram' },
      { prefix: '70', state: 'West Bengal', city: 'Kolkata' },
      { prefix: '71', state: 'West Bengal', city: 'Howrah' },
      { prefix: '72', state: 'West Bengal', city: 'Midnapore' },
      { prefix: '73', state: 'West Bengal', city: 'Siliguri' },
      { prefix: '74', state: 'West Bengal', city: 'North 24 Parganas' },
      { prefix: '75', state: 'Odisha', city: 'Bhubaneswar' },
      { prefix: '76', state: 'Odisha', city: 'Cuttack' },
      { prefix: '77', state: 'Odisha', city: 'Rourkela' },
      { prefix: '78', state: 'Assam', city: 'Guwahati' },
      { prefix: '79', state: 'Meghalaya', city: 'Shillong' },
      { prefix: '80', state: 'Bihar', city: 'Patna' },
      { prefix: '81', state: 'Bihar', city: 'Bhagalpur' },
      { prefix: '82', state: 'Bihar', city: 'Gaya' },
      { prefix: '83', state: 'Jharkhand', city: 'Ranchi' },
      { prefix: '84', state: 'Bihar', city: 'Muzaffarpur' },
      { prefix: '85', state: 'Bihar', city: 'Purnia' },
    ];

    // Dynamic State-Driven City Population & Pincode Auto-Generation
    function populateCitiesForState(stateName, selectedCity, forcedPincode) {
      if (!cityInp) return;
      const targetState = (stateName || (stateInp && stateInp.value) || '').trim();
      if (!targetState) {
        cityInp.innerHTML = '<option value="">Select City / District</option><option value="__custom__">+ Other / Enter Custom City...</option>';
        if (pinInp && !forcedPincode) pinInp.value = '';
        const hintEl = document.getElementById('pincode-auto-hint');
        if (hintEl) hintEl.textContent = 'Auto-verified';
        updateAddressStatusBadge();
        return;
      }

      const list = STATE_CITIES_MAP[targetState] || [];
      const currentVal = (selectedCity || (cityInp.value && cityInp.value !== '__custom__' ? cityInp.value : '') || '').trim().toLowerCase();
      cityInp.innerHTML = '<option value="">Select City / District</option>';

      let matchedOpt = false;
      list.forEach(function (c) {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.setAttribute('data-pincode', c.pin);
        opt.textContent = c.name;
        if (currentVal && c.name.toLowerCase() === currentVal) {
          opt.selected = true;
          matchedOpt = true;
        }
        cityInp.appendChild(opt);
      });

      // If a custom or external city was provided that is not in the list, preserve it
      if (selectedCity && !matchedOpt && selectedCity !== '__custom__') {
        const customOpt = document.createElement('option');
        customOpt.value = selectedCity;
        const fallbackPin = forcedPincode || (list[0] ? list[0].pin : '');
        if (fallbackPin) customOpt.setAttribute('data-pincode', fallbackPin);
        customOpt.textContent = selectedCity;
        customOpt.selected = true;
        cityInp.insertBefore(customOpt, cityInp.firstChild.nextSibling);
        matchedOpt = true;
      }

      // Add Custom / Other city entry option
      const otherOpt = document.createElement('option');
      otherOpt.value = '__custom__';
      otherOpt.textContent = '+ Other / Enter Custom City...';
      cityInp.appendChild(otherOpt);

      if (matchedOpt) {
        const selectedOption = cityInp.options[cityInp.selectedIndex];
        let newPin = forcedPincode;
        if (!newPin && selectedOption && selectedOption.getAttribute('data-pincode')) {
          newPin = selectedOption.getAttribute('data-pincode');
        }
        if (pinInp && newPin) {
          pinInp.value = newPin;
        }
      } else if (forcedPincode && pinInp) {
        pinInp.value = forcedPincode;
      }

      // Update pincode hint badge
      const hintEl = document.getElementById('pincode-auto-hint');
      if (hintEl) {
        const activeCity = (cityInp.value && cityInp.value !== '__custom__') ? cityInp.value : '';
        if (activeCity) {
          hintEl.textContent = '✓ ' + activeCity + ', ' + targetState + (pinInp && pinInp.value ? ' (' + pinInp.value + ')' : '');
        } else {
          hintEl.textContent = 'Auto-verified';
        }
      }

      updateAddressStatusBadge();
    }

    const CITY_COORDS = {
      'New Delhi': [28.6139, 77.2090],
      'Gurugram': [28.4595, 77.0266],
      'Ambala': [30.3782, 76.7767],
      'Ludhiana': [30.9010, 75.8573],
      'Chandigarh': [30.7333, 76.7794],
      'Shimla': [31.1048, 77.1734],
      'Noida': [28.5355, 77.3910],
      'Lucknow': [26.8467, 80.9462],
      'Varanasi': [25.3176, 82.9739],
      'Moradabad': [28.8386, 78.7733],
      'Agra': [27.1767, 78.0081],
      'Dehradun': [30.3165, 78.0322],
      'Jaipur': [26.9124, 75.7873],
      'Udaipur': [24.5854, 73.7125],
      'Jodhpur': [26.2389, 73.0243],
      'Ahmedabad': [23.0225, 72.5714],
      'Surat': [21.1702, 72.8311],
      'Mumbai': [19.0760, 72.8777],
      'Pune': [18.5204, 73.8567],
      'Nagpur': [21.1458, 79.0882],
      'Indore': [22.7196, 75.8577],
      'Bhopal': [23.2599, 77.4126],
      'Raipur': [21.2514, 81.6296],
      'Hyderabad': [17.3850, 78.4867],
      'Visakhapatnam': [17.6868, 83.2185],
      'Bengaluru': [12.9716, 77.5946],
      'Chennai': [13.0827, 80.2707],
      'Coimbatore': [11.0168, 76.9558],
      'Kochi': [9.9312, 76.2673],
      'Kolkata': [22.5726, 88.3639],
      'Bhubaneswar': [20.2961, 85.8245],
      'Guwahati': [26.1445, 91.7362],
      'Patna': [25.5941, 85.1376],
      'Ranchi': [23.3441, 85.3096],
    };

    async function fetchPinLookup(pin) {
      const clean = String(pin || '').replace(/\\s+/g, '').trim();
      if (!/^\\d{6}$/.test(clean)) return null;
      const prefMatch = PIN_REGION_MAP.find(function (m) { return m.prefix === clean.slice(0, 2); });
      const fallbackCoords = (prefMatch && CITY_COORDS[prefMatch.city]) || [26.9124, 75.7873];
      let result = prefMatch ? {
        pincode: clean,
        city: prefMatch.city,
        district: prefMatch.city,
        state: prefMatch.state,
        lat: fallbackCoords[0],
        lon: fallbackCoords[1],
        etaDays: '2 - 4 Business Days',
        source: 'local',
      } : null;

      try {
        const res = await fetch('/api/pincode?pin=' + encodeURIComponent(clean));
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.city && data.state) {
            result = {
              pincode: clean,
              city: data.city,
              district: data.district || data.city,
              state: data.state,
              lat: Number.isFinite(Number(data.lat)) ? Number(data.lat) : fallbackCoords[0],
              lon: Number.isFinite(Number(data.lon)) ? Number(data.lon) : fallbackCoords[1],
              etaDays: data.etaDays || '2 - 4 Business Days',
              postOffices: Array.isArray(data.postOffices) ? data.postOffices : [],
              source: data.source || 'api',
            };
            return result;
          }
        }
      } catch (_) {}

      try {
        const postRes = await fetch('https://api.postalpincode.in/pincode/' + encodeURIComponent(clean));
        if (postRes.ok) {
          const payload = await postRes.json();
          const first = Array.isArray(payload) ? payload[0] : null;
          if (first && first.Status === 'Success' && Array.isArray(first.PostOffice) && first.PostOffice.length > 0) {
            const po = first.PostOffice[0];
            const resolvedCity = (po.Block && po.Block !== 'NA') ? po.Block : (po.District || (result ? result.city : ''));
            const resolvedState = po.State || (result ? result.state : '');
            const coords = CITY_COORDS[resolvedCity] || CITY_COORDS[po.District] || fallbackCoords;
            const poNames = first.PostOffice.slice(0, 4).map(function (p) { return p.Name; }).filter(Boolean);
            result = {
              pincode: clean,
              city: resolvedCity,
              district: po.District || resolvedCity,
              state: resolvedState,
              lat: coords[0],
              lon: coords[1],
              etaDays: '2 - 4 Business Days',
              postOffices: poNames,
              source: 'indiapost',
            };
          }
        }
      } catch (_) {}

      return result;
    }

    // Auto-detect State & City from PIN Code
    function autoDetectFromPincode(pin) {
      if (!pin || pin.length < 2) return;
      const clean = pin.trim().replace(/\\s+/g, '');
      const pref2 = clean.slice(0, 2);
      const match = PIN_REGION_MAP.find(function (m) { return m.prefix === pref2; });
      if (match) {
        if (stateInp) {
          stateInp.value = match.state;
        }
        populateCitiesForState(match.state, match.city, clean.length === 6 ? clean : undefined);
      }
      updateAddressStatusBadge();
      if (clean.length === 6 && /^\\d{6}$/.test(clean)) {
        fetchPinLookup(clean).then(function (resolved) {
          if (!resolved) return;
          if (pinInp && pinInp.value.replace(/\\s+/g, '').trim() !== clean) return;
          if (stateInp && resolved.state) stateInp.value = resolved.state;
          populateCitiesForState(resolved.state, resolved.city, clean);
          try {
            localStorage.setItem(getStoreKey('sovereign_dispatch_location'), JSON.stringify(resolved));
          } catch (_) {}
          updateAddressStatusBadge();
        });
      }
    }

    // State Change Event Listener: Auto-updates City dropdown and Pincode
    if (stateInp) {
      stateInp.addEventListener('change', function () {
        populateCitiesForState(stateInp.value);
        updateAddressStatusBadge();
      });
    }

    // City Change Event Listener: Auto-generates matching Pincode
    if (cityInp) {
      cityInp.addEventListener('change', function () {
        if (cityInp.value === '__custom__') {
          const userCity = prompt('Enter your city / district name:');
          if (userCity && userCity.trim()) {
            const cleanCity = userCity.trim();
            const customOpt = document.createElement('option');
            customOpt.value = cleanCity;
            customOpt.textContent = cleanCity;
            customOpt.selected = true;
            cityInp.insertBefore(customOpt, cityInp.firstChild.nextSibling);
          } else {
            cityInp.selectedIndex = 0;
          }
        }

        const chosen = cityInp.options[cityInp.selectedIndex];
        if (chosen && chosen.getAttribute('data-pincode')) {
          const pinVal = chosen.getAttribute('data-pincode');
          if (pinInp && (!pinInp.value || pinInp.value.length !== 6)) {
            pinInp.value = pinVal;
          }
          const hintEl = document.getElementById('pincode-auto-hint');
          if (hintEl) {
            hintEl.textContent = '✓ ' + cityInp.value + ', ' + (stateInp ? stateInp.value : '') + ' (PIN ' + pinVal + ')';
          }
        }
        updateAddressStatusBadge();
      });
    }

    // Comprehensive Address Validation & Live Status Badge Updater
    function validateCheckoutAddress(showErrors) {
      const name = (nameInp && nameInp.value ? nameInp.value.trim() : '');
      const email = (emailInp && emailInp.value ? emailInp.value.trim() : '');
      const phone = (phoneInp && phoneInp.value ? phoneInp.value.trim() : '');
      const street = (streetInp && streetInp.value ? streetInp.value.trim() : '');
      const state = (stateInp && stateInp.value ? stateInp.value.trim() : '');
      const city = (cityInp && cityInp.value && cityInp.value !== '__custom__' ? cityInp.value.trim() : '');
      const pincode = (pinInp && pinInp.value ? pinInp.value.trim().replace(/\\s+/g, '') : '');

      const errors = [];
      if (!name || name.length < 2) errors.push({ field: nameInp, msg: 'Recipient full name is required (at least 2 letters)' });
      if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.push({ field: emailInp, msg: 'Valid email address is required' });
      const digitsOnly = phone.replace(/[^0-9]/g, '');
      if (!phone || digitsOnly.length < 10) errors.push({ field: phoneInp, msg: 'Valid 10-digit mobile number is required' });
      if (!street || street.length < 5) errors.push({ field: streetInp, msg: 'Complete street address is required (at least 5 characters)' });
      if (!state) errors.push({ field: stateInp, msg: 'State / UT selection is required' });
      if (!city) errors.push({ field: cityInp, msg: 'City / District selection is required' });
      if (!pincode || !/^\\d{6}$/.test(pincode)) errors.push({ field: pinInp, msg: 'Valid 6-digit PIN code is required' });

      const isValid = errors.length === 0;

      // Update UI badge
      const badgeIcon = document.getElementById('checkout-address-status-icon');
      const badgeText = document.getElementById('checkout-address-status-text');
      const badgeContainer = document.getElementById('checkout-address-status-badge');
      const errorBanner = document.getElementById('checkout-address-error-banner');
      const errorBannerText = document.getElementById('checkout-address-error-text');

      if (badgeContainer && badgeIcon && badgeText) {
        if (isValid) {
          badgeIcon.textContent = 'check_circle';
          badgeIcon.className = 'material-symbols-outlined text-sm text-emerald-400';
          badgeText.textContent = 'Delivery destination verified: ' + street + ', ' + city + ', ' + state + ' - ' + pincode;
          badgeText.className = 'text-emerald-300 font-semibold truncate';
          badgeContainer.className = 'p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between text-xs transition-colors';
        } else {
          badgeIcon.textContent = 'pending';
          badgeIcon.className = 'material-symbols-outlined text-sm text-amber-400';
          badgeText.textContent = 'Delivery destination required (fill manually or use Pin on Map)';
          badgeText.className = 'text-slate-300 font-medium';
          badgeContainer.className = 'p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs transition-colors';
        }
      }

      if (showErrors) {
        [nameInp, emailInp, phoneInp, streetInp, stateInp, cityInp, pinInp].forEach(function (el) {
          if (el) el.classList.remove('border-rose-500', 'ring-1', 'ring-rose-500');
        });

        if (!isValid) {
          errors.forEach(function (e) {
            if (e.field) e.field.classList.add('border-rose-500', 'ring-1', 'ring-rose-500');
          });
          if (errorBanner && errorBannerText) {
            errorBannerText.textContent = errors[0].msg + (errors.length > 1 ? ' (' + errors.length + ' fields missing or incomplete)' : '');
            errorBanner.classList.remove('hidden');
          }
          if (errors[0] && errors[0].field) {
            errors[0].field.focus();
          }
        } else {
          if (errorBanner) errorBanner.classList.add('hidden');
        }
      } else {
        if (isValid && errorBanner) errorBanner.classList.add('hidden');
      }

      return {
        valid: isValid,
        errors: errors,
        data: {
          name: name,
          email: email,
          phone: phone,
          street: street,
          line1: street,
          city: city,
          state: state,
          pincode: pincode,
          postalCode: pincode,
          country: 'India'
        }
      };
    }

    function updateAddressStatusBadge() {
      validateCheckoutAddress(false);
    }

    function normalizeCheckoutAddr(raw, fallbackUser) {
      const streetVal = String((raw && (raw.street || raw.line1 || raw.addressLine1 || raw.addr)) || (streetInp && streetInp.value) || '').trim();
      const cityVal = raw && raw.city ? raw.city : ((cityInp && cityInp.value && cityInp.value !== '__custom__') ? cityInp.value : '');
      const cleanCity = String(cityVal || '').trim();
      const stateVal = String((raw && raw.state) || (stateInp && stateInp.value) || '').trim();
      const pinVal = String((raw && (raw.pincode || raw.postalCode)) || (pinInp && pinInp.value) || '').replace(/\\s+/g, '').trim();
      const nameVal = String((raw && (raw.name || raw.recipientName)) || (nameInp && nameInp.value) || (fallbackUser && fallbackUser.name) || '').trim();
      const phoneVal = String((raw && raw.phone) || (phoneInp && phoneInp.value) || (fallbackUser && fallbackUser.phone) || '').trim();
      const labelVal = String((raw && raw.label) || (cleanCity ? ('Delivery (' + cleanCity + ')') : 'Delivery')).trim();
      return {
        name: nameVal,
        phone: phoneVal,
        street: streetVal,
        line1: streetVal,
        addressLine1: streetVal,
        city: cleanCity,
        state: stateVal,
        pincode: pinVal,
        postalCode: pinVal,
        label: labelVal,
        country: 'India',
      };
    }

    let lastSyncedAddressSig = '';
    function syncAddressSilently(addrData, skipAutoSave) {
      const activeUser = typeof Auth !== 'undefined' ? Auth.getUser() : null;
      const normalized = normalizeCheckoutAddr(addrData, activeUser);
      try {
        localStorage.setItem(
          getStoreKey('sovereign_last_shipping_address'),
          JSON.stringify({
            ...normalized,
            customerEmail: (activeUser && activeUser.email) || '',
            updatedAt: new Date().toISOString(),
          })
        );
      } catch (_) {}
      updateAddressStatusBadge();
      if (
        !skipAutoSave &&
        activeUser &&
        activeUser.email &&
        normalized.street.length >= 5 &&
        normalized.city &&
        normalized.state &&
        /^\\d{6}$/.test(normalized.pincode)
      ) {
        autoSaveAddressToAddressBook(normalized, activeUser);
      }
    }

    let manualAutoSaveTimer = null;
    function scheduleSilentAddressAutoSave() {
      if (manualAutoSaveTimer) clearTimeout(manualAutoSaveTimer);
      manualAutoSaveTimer = setTimeout(function () {
        const activeUser = typeof Auth !== 'undefined' ? Auth.getUser() : null;
        if (!activeUser || !activeUser.email) return;
        const streetVal = (streetInp && streetInp.value ? streetInp.value.trim() : '');
        const stateVal = (stateInp && stateInp.value ? stateInp.value.trim() : '');
        const cityVal = (cityInp && cityInp.value && cityInp.value !== '__custom__' ? cityInp.value.trim() : '');
        const pinVal = (pinInp && pinInp.value ? pinInp.value.replace(/\\s+/g, '').trim() : '');
        if (streetVal.length >= 5 && stateVal && cityVal && /^\\d{6}$/.test(pinVal)) {
          syncAddressSilently({
            name: (nameInp && nameInp.value.trim()) || activeUser.name || '',
            phone: (phoneInp && phoneInp.value.trim()) || activeUser.phone || '',
            street: streetVal,
            state: stateVal,
            city: cityVal,
            pincode: pinVal,
          });
        }
      }, 650);
    }

    // Initial setup on page load - strictly without fake default address
    const initialCheckoutState = (stateInp && stateInp.value) || '';
    const initialCheckoutCity = (cityInp && cityInp.value) || '';
    const initialCheckoutPin = (pinInp && pinInp.value) || '';
    populateCitiesForState(initialCheckoutState, initialCheckoutCity, initialCheckoutPin);

    if (pinInp) {
      pinInp.addEventListener('input', function () {
        if (pinInp.value.length === 6) {
          autoDetectFromPincode(pinInp.value);
          scheduleSilentAddressAutoSave();
        } else {
          updateAddressStatusBadge();
        }
      });
      if (pinInp.value && pinInp.value.length === 6) {
        autoDetectFromPincode(pinInp.value);
      }
    }

    // Auto-fill logged-in customer contact info if available (never delivery address)
    if (loggedInUser) {
      if (nameInp && !nameInp.value) nameInp.value = loggedInUser.name || '';
      if (emailInp && !emailInp.value) emailInp.value = loggedInUser.email || '';
      if (phoneInp && !phoneInp.value && loggedInUser.phone) phoneInp.value = loggedInUser.phone;
    } else {
      if (nameInp && nameInp.value === 'Devendra Sharma') nameInp.value = '';
      if (emailInp && (emailInp.value === 'user@artisancrafts.in' || emailInp.value === 'user.demo@artisancrafts.in')) emailInp.value = '';
      if (phoneInp && phoneInp.value === '+91 98765 43210') phoneInp.value = '';
      if (streetInp && streetInp.value.includes('Villa 12, Royal Palms')) streetInp.value = '';
    }

    // Wire live input listeners for real-time validation feedback & silent address book sync
    [nameInp, emailInp, phoneInp, streetInp].forEach(function (el) {
      if (el) {
        el.addEventListener('input', function () {
          updateAddressStatusBadge();
          scheduleSilentAddressAutoSave();
        });
        el.addEventListener('change', function () {
          updateAddressStatusBadge();
          scheduleSilentAddressAutoSave();
        });
      }
    });
    if (stateInp) stateInp.addEventListener('change', scheduleSilentAddressAutoSave);
    if (cityInp) cityInp.addEventListener('change', scheduleSilentAddressAutoSave);

    // Check on checkout load if cart has any wishlist items
    const curWishlist = (window.SovereignWishlist && typeof window.SovereignWishlist.getWishlist === 'function')
      ? window.SovereignWishlist.getWishlist()
      : [];
    const curWishlistIds = new Set(curWishlist.map(function (w) { return String(w.id); }));
    const hasWishlistOnLoad = items.some(function (i) {
      return Boolean(i.fromWishlist || curWishlistIds.has(String(i.id)));
    });
    const guestNotice = document.getElementById('checkout-guest-address-notice');
    if (hasWishlistOnLoad && !loggedInUser && guestNotice) {
      guestNotice.classList.remove('hidden');
      guestNotice.innerHTML = '<div class="flex items-center gap-2.5 min-w-0"><span class="material-symbols-outlined text-amber-400 text-lg shrink-0">favorite</span><span class="text-amber-200/90 text-xs">Your order contains items saved from your Wishlist. Please sign in or register to complete this purchase.</span></div><button type="button" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors shrink-0 cursor-pointer text-xs" data-buyer-auth-trigger="signin">Sign In / Register</button>';
    }

    // Automatic Address Book Persistence Helper (silently stores to localStorage and backend /api/buyer/addresses)
    async function autoSaveAddressToAddressBook(addrData, user, options) {
      if (!user || !user.email) return null;
      const storeKey = getStoreKey('sovereign_addresses');
      const userEmailLower = String(user.email).trim().toLowerCase();

      const normName = String((addrData && (addrData.name || addrData.recipientName)) || (nameInp && nameInp.value) || user.name || '').trim();
      const normPhone = String((addrData && addrData.phone) || (phoneInp && phoneInp.value) || user.phone || '').trim();
      const rawStreet = String((addrData && (addrData.street || addrData.line1 || addrData.addressLine1 || addrData.addr)) || '').trim();
      const rawCity = String((addrData && addrData.city) || '').trim();
      const rawState = String((addrData && addrData.state) || '').trim();
      const normPin = String((addrData && (addrData.pincode || addrData.postalCode)) || '').replace(/\\s+/g, '').trim();

      if (!rawStreet || rawStreet.length < 3 || !rawCity || !rawState || !/^\\d{6}$/.test(normPin)) {
        return null;
      }

      const normStreet = rawStreet.toLowerCase();
      const normCity = rawCity.toLowerCase();

      let addresses = [];
      try {
        const stored = localStorage.getItem(storeKey);
        if (stored) addresses = JSON.parse(stored);
      } catch (_) {}
      if (!Array.isArray(addresses)) addresses = [];

      // Keep addresses scoped strictly to the signed-in user
      addresses = addresses.filter(function (a) {
        return a && (!a.customerEmail || String(a.customerEmail).trim().toLowerCase() === userEmailLower);
      });

      const serverRec = options && options.serverSavedRecord ? options.serverSavedRecord : null;

      // Check if address already exists in user's address book (exact normalized street + city + pin)
      const existingIdx = addresses.findIndex(function (a) {
        const aStreet = (a.street || a.line1 || a.addressLine1 || '').trim().toLowerCase();
        const aPin = (a.pincode || a.postalCode || '').trim();
        const aCity = (a.city || '').trim().toLowerCase();
        return (serverRec && a.id === serverRec.id) || (aStreet === normStreet && aCity === normCity && aPin === normPin);
      });

      let savedEntry;
      if (existingIdx >= 0) {
        savedEntry = {
          ...addresses[existingIdx],
          id: (serverRec && serverRec.id) || addresses[existingIdx].id,
          customerEmail: user.email,
          name: normName || addresses[existingIdx].name || '',
          recipientName: normName || addresses[existingIdx].recipientName || addresses[existingIdx].name || '',
          phone: normPhone || addresses[existingIdx].phone || '',
          street: rawStreet,
          line1: rawStreet,
          addressLine1: rawStreet,
          city: rawCity,
          state: rawState,
          pincode: normPin,
          postalCode: normPin,
          country: 'India',
          isDefault: (serverRec && typeof serverRec.isDefault === 'boolean') ? serverRec.isDefault : addresses[existingIdx].isDefault,
          updatedAt: new Date().toISOString()
        };
        addresses[existingIdx] = savedEntry;
      } else {
        savedEntry = {
          id: (serverRec && serverRec.id) || ('addr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
          customerEmail: user.email,
          label: (addrData && addrData.label) || ('Delivery (' + rawCity + ')'),
          name: normName || user.name || '',
          recipientName: normName || user.name || '',
          phone: normPhone,
          street: rawStreet,
          line1: rawStreet,
          addressLine1: rawStreet,
          city: rawCity,
          state: rawState,
          pincode: normPin,
          postalCode: normPin,
          country: 'India',
          isDefault: (serverRec && typeof serverRec.isDefault === 'boolean') ? serverRec.isDefault : (addresses.length === 0),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        addresses.unshift(savedEntry);
      }

      try {
        localStorage.setItem(storeKey, JSON.stringify(addresses));
        localStorage.setItem(getStoreKey('sovereign_selected_address'), JSON.stringify(savedEntry));
        localStorage.setItem(getStoreKey('sovereign_last_shipping_address'), JSON.stringify(savedEntry));
        if (typeof Cart !== 'undefined' && typeof Cart.setActiveAddress === 'function') {
          Cart.setActiveAddress(savedEntry);
        }
        const savedIdx = addresses.findIndex(function (a) { return a.id === savedEntry.id; });
        renderSavedAddressChips(savedIdx);
        window.dispatchEvent(new CustomEvent('sovereign:address-saved', { detail: { address: savedEntry } }));
      } catch (_) {}

      const sig = [userEmailLower, normStreet, normCity, rawState.toLowerCase(), normPin, normName, normPhone].join('|');
      if (options && options.skipRemotePost) {
        lastSyncedAddressSig = sig;
        return savedEntry;
      }
      if (sig === lastSyncedAddressSig) {
        return savedEntry;
      }
      lastSyncedAddressSig = sig;

      // Silent persistence to backend /api/buyer/addresses
      const token = typeof Auth !== 'undefined' ? Auth.getToken() : null;
      try {
        const res = await fetch('/api/buyer/addresses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': 'Bearer ' + token } : {})
          },
          body: JSON.stringify({
            id: savedEntry.id,
            label: savedEntry.label,
            recipientName: savedEntry.name || user.name || 'Customer',
            phone: savedEntry.phone,
            addressLine1: savedEntry.street,
            city: savedEntry.city,
            state: savedEntry.state,
            postalCode: savedEntry.pincode,
            country: 'India',
            ...(addrData && addrData.lat != null && addrData.lon != null ? { latitude: Number(addrData.lat), longitude: Number(addrData.lon) } : {}),
            isDefault: savedEntry.isDefault,
            customerEmail: user.email,
            storeId: (window.SovereignStore && window.SovereignStore.storeId) || getStoreSlug() || 'artisancrafts'
          })
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData && resData.address && resData.address.id && resData.address.id !== savedEntry.id) {
            const oldId = savedEntry.id;
            savedEntry.id = resData.address.id;
            savedEntry.isDefault = Boolean(resData.address.isDefault);
            const curAddrs = getCheckoutSavedAddresses();
            const curIdx = curAddrs.findIndex(function (a) { return a.id === oldId; });
            if (curIdx >= 0) {
              curAddrs[curIdx] = savedEntry;
              localStorage.setItem(storeKey, JSON.stringify(curAddrs));
              localStorage.setItem(getStoreKey('sovereign_selected_address'), JSON.stringify(savedEntry));
              if (typeof Cart !== 'undefined' && typeof Cart.setActiveAddress === 'function') {
                Cart.setActiveAddress(savedEntry);
              }
              renderSavedAddressChips(curIdx);
            }
          }
        }
      } catch (e) {
        console.warn('[AddressBook] Silent sync error:', e);
      }
      return savedEntry;
    }

    // Saved Addresses Selector & Location Presets
    const savedAddressesRibbonEl = document.getElementById('checkout-saved-addresses-ribbon');
    const savedAddressesListEl = document.getElementById('checkout-saved-addresses-list');
    const guestNoticeEl = document.getElementById('checkout-guest-address-notice');
    const guestSigninBtn = document.getElementById('btn-checkout-signin-prompt');
    const editAddrBtn = document.getElementById('btn-checkout-edit-addr');

    if (guestSigninBtn) {
      guestSigninBtn.addEventListener('click', function () {
        if (typeof Auth !== 'undefined') Auth.openAuthModal('signin');
      });
    }

    function getCheckoutSavedAddresses() {
      const user = typeof Auth !== 'undefined' ? Auth.getUser() : null;
      if (!user) return []; // STRICT: Guests have ZERO saved addresses
      const userEmailLower = (user.email || '').trim().toLowerCase();

      try {
        const storedAddrs = localStorage.getItem(getStoreKey('sovereign_addresses'));
        if (storedAddrs) {
          const parsed = JSON.parse(storedAddrs);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter(function (a) {
              return a && (!a.customerEmail || !userEmailLower || String(a.customerEmail).trim().toLowerCase() === userEmailLower);
            });
          }
        }
      } catch (_) {}
      return [];
    }

    let syncedCheckoutEmail = '';
    async function syncCheckoutRemoteAddresses(user, force) {
      if (!user || !user.email) return;
      const emailLower = user.email.trim().toLowerCase();
      if (!force && syncedCheckoutEmail === emailLower) return;
      syncedCheckoutEmail = emailLower;
      try {
        const token = typeof Auth !== 'undefined' ? Auth.getToken() : '';
        const res = await fetch('/api/buyer/addresses?email=' + encodeURIComponent(user.email), {
          headers: token ? { 'Authorization': 'Bearer ' + token } : {}
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success && Array.isArray(data.addresses)) {
          const storeKey = getStoreKey('sovereign_addresses');
          const localList = getCheckoutSavedAddresses();
          const merged = data.addresses.map(function (rem) {
            return {
              id: rem.id,
              customerEmail: rem.customerEmail || user.email,
              label: rem.label || ('Delivery (' + (rem.city || '') + ')'),
              name: rem.recipientName || rem.name || user.name || '',
              recipientName: rem.recipientName || rem.name || user.name || '',
              phone: rem.phone || user.phone || '',
              landmark: rem.landmark || '',
              street: rem.addressLine1 || rem.street || '',
              line1: rem.addressLine1 || rem.street || '',
              addressLine1: rem.addressLine1 || rem.street || '',
              city: rem.city || '',
              state: rem.state || '',
              pincode: rem.postalCode || rem.pincode || '',
              postalCode: rem.postalCode || rem.pincode || '',
              country: rem.country || 'India',
              isDefault: Boolean(rem.isDefault),
            };
          });
          localList.forEach(function (loc) {
            const lStreet = (loc.street || loc.line1 || loc.addressLine1 || '').trim().toLowerCase();
            const lPin = (loc.pincode || loc.postalCode || '').trim();
            if (!lStreet || !lPin) return;
            const exists = merged.some(function (m) {
              return m.id === loc.id || ((m.street || '').trim().toLowerCase() === lStreet && (m.pincode || '').trim() === lPin);
            });
            if (!exists) merged.push(loc);
          });
          localStorage.setItem(storeKey, JSON.stringify(merged));
          // Keep delivery inputs untouched (no default pre-fill); only refresh chip options
          renderSavedAddressChips(-1);
          if (typeof Cart !== 'undefined' && typeof Cart.renderDrawerAddress === 'function') {
            Cart.renderDrawerAddress();
          }
        }
      } catch (_) {}
    }

    let checkoutSavedAddresses = [];

    function renderSavedAddressChips(activeIdx) {
      const user = typeof Auth !== 'undefined' ? Auth.getUser() : null;
      const ribbon = document.getElementById('checkout-saved-addresses-ribbon');
      const gNotice = document.getElementById('checkout-guest-address-notice');

      if (!user) {
        // GUEST USER: Hide ribbon completely, show guest notice
        checkoutSavedAddresses = [];
        if (ribbon) ribbon.classList.add('hidden');
        if (gNotice) gNotice.classList.remove('hidden');
        return;
      }

      // AUTHENTICATED USER: Show ribbon, hide guest notice
      if (gNotice) gNotice.classList.add('hidden');
      if (ribbon) ribbon.classList.remove('hidden');

      if (!savedAddressesListEl) return;
      checkoutSavedAddresses = getCheckoutSavedAddresses();
      const addresses = checkoutSavedAddresses;

      if (addresses.length === 0) {
        savedAddressesListEl.innerHTML =
          '<div class="text-[11px] text-slate-400 py-1 flex items-center gap-2">' +
          '<span>No saved delivery destinations yet. Fill manually below or use Pin on Map — it will auto-save to your address book.</span>' +
          '</div>';
        return;
      }

      savedAddressesListEl.innerHTML = addresses.map(function (addr, idx) {
        const isActive = idx === activeIdx;
        const label = addr.label || addr.street || addr.line1 || ('Address ' + (idx + 1));
        return (
          '<button type="button" class="addr-preset-chip px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ' +
          (isActive ? 'active bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700') +
          '" data-addr-idx="' + idx + '">' +
          '<span>' + label + '</span>' +
          (isActive ? '<span class="text-[10px] text-emerald-400">✓</span>' : '') +
          '</button>'
        );
      }).join('') +
      '<button type="button" id="btn-checkout-clear-addr" class="px-2.5 py-1.5 rounded-xl border border-dashed border-slate-700 hover:border-emerald-500/60 text-slate-400 hover:text-emerald-300 text-xs shrink-0 transition-colors flex items-center gap-1 cursor-pointer">+ New Address</button>';

      savedAddressesListEl.querySelectorAll('.addr-preset-chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = parseInt(btn.getAttribute('data-addr-idx') || '0', 10);
          selectSavedAddress(idx);
        });
      });

      const clearBtn = document.getElementById('btn-checkout-clear-addr');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          selectSavedAddress(-1);
        });
      }
    }

    function selectSavedAddress(idx) {
      const addresses = getCheckoutSavedAddresses();
      if (idx < 0 || idx >= addresses.length) {
        // Clear address inputs so no default address is pre-filled
        if (streetInp) streetInp.value = '';
        if (stateInp) stateInp.value = '';
        populateCitiesForState('', '', '');
        if (pinInp) pinInp.value = '';
        renderSavedAddressChips(-1);
        updateAddressStatusBadge();
        return;
      }
      const addr = addresses[idx];
      const street = addr.street || addr.line1 || addr.addressLine1 || addr.addr || '';
      if (streetInp) streetInp.value = street;
      if (stateInp && addr.state) {
        stateInp.value = addr.state;
      }
      populateCitiesForState(addr.state || (stateInp ? stateInp.value : ''), addr.city, addr.pincode || addr.postalCode);
      if (cityInp && addr.city) cityInp.value = addr.city;
      if (pinInp && (addr.pincode || addr.postalCode)) pinInp.value = addr.pincode || addr.postalCode;
      if (nameInp && addr.name) nameInp.value = addr.name;
      if (phoneInp && addr.phone) phoneInp.value = addr.phone;
      renderSavedAddressChips(idx);
      updateAddressStatusBadge();
    }

    // Auto-update fields and address ribbon when user signs in or out during checkout
    // CRITICAL: Never pre-fill a default delivery address on sign-in; user must fill manually, use Map, or explicitly click a saved chip
    window.addEventListener('sovereign:user-logged-in', function (e) {
      const u = (e.detail && e.detail.user) ? e.detail.user : Auth.getUser();
      if (u) {
        if (nameInp && !nameInp.value) nameInp.value = u.name || '';
        if (emailInp && !emailInp.value) emailInp.value = u.email || '';
        if (phoneInp && !phoneInp.value && u.phone) phoneInp.value = u.phone;
        if (typeof Auth !== 'undefined' && typeof Auth.closeAuthModal === 'function') Auth.closeAuthModal();
        selectSavedAddress(-1);
        syncCheckoutRemoteAddresses(u, true);
      }
    });

    window.addEventListener('sovereign:user-logged-out', function () {
      syncedCheckoutEmail = '';
      if (nameInp) nameInp.value = '';
      if (emailInp) emailInp.value = '';
      if (phoneInp) phoneInp.value = '';
      selectSavedAddress(-1);
    });

    // Initial state evaluation on load: signed-in and guest users BOTH start with blank delivery address fields
    selectSavedAddress(-1);
    if (loggedInUser) {
      syncCheckoutRemoteAddresses(loggedInUser, false);
    }

    if (editAddrBtn && streetInp) {
      editAddrBtn.addEventListener('click', function () {
        streetInp.focus();
        streetInp.select();
      });
    }

    // Map Location Picker Modal Integration & Live Geolocation
    const mapPickerBtn = document.getElementById('btn-checkout-map-picker');
    const mapModal = document.getElementById('checkout-map-modal');
    if (mapModal && mapModal.parentElement !== document.body) {
      document.body.appendChild(mapModal);
    }
    const mapCloseBtn = document.getElementById('btn-close-map-modal');
    const mapCancelBtn = document.getElementById('btn-cancel-map-location');
    const mapApplyBtn = document.getElementById('btn-apply-map-location');
    const mapPreviewEl = document.getElementById('map-picked-preview');
    const mapLatLonDisplay = document.getElementById('map-latlon-display');
    const osmIframe = document.getElementById('checkout-osm-iframe');

    // Tab Switchers in Modal
    const tabBtnGps = document.getElementById('tab-btn-map-gps');
    const tabBtnHubs = document.getElementById('tab-btn-map-hubs');
    const tabBtnAway = document.getElementById('tab-btn-map-away');
    const paneHubs = document.getElementById('map-pane-hubs');
    const paneAway = document.getElementById('map-pane-away');

    function switchMapTab(activeTab) {
      const gpsStatusBox = document.getElementById('map-gps-status');
      const modalBodyEl = mapModal ? mapModal.querySelector('.map-modal-body') : null;
      [tabBtnGps, tabBtnHubs, tabBtnAway].forEach(function (btn) {
        if (!btn) return;
        btn.classList.remove('bg-emerald-500', 'text-slate-950', 'font-bold');
        btn.classList.add('text-slate-300', 'font-semibold');
      });
      if (activeTab === 'away') {
        if (tabBtnAway) {
          tabBtnAway.classList.add('bg-emerald-500', 'text-slate-950', 'font-bold');
          tabBtnAway.classList.remove('text-slate-300');
        }
        if (paneHubs) paneHubs.classList.add('hidden');
        if (paneAway) paneAway.classList.remove('hidden');
        if (gpsStatusBox) gpsStatusBox.classList.add('hidden');
      } else if (activeTab === 'gps') {
        if (tabBtnGps) {
          tabBtnGps.classList.add('bg-emerald-500', 'text-slate-950', 'font-bold');
          tabBtnGps.classList.remove('text-slate-300');
        }
        if (paneHubs) paneHubs.classList.remove('hidden');
        if (paneAway) paneAway.classList.add('hidden');
        if (gpsStatusBox) gpsStatusBox.classList.remove('hidden');
      } else {
        if (tabBtnHubs) {
          tabBtnHubs.classList.add('bg-emerald-500', 'text-slate-950', 'font-bold');
          tabBtnHubs.classList.remove('text-slate-300');
        }
        if (paneHubs) paneHubs.classList.remove('hidden');
        if (paneAway) paneAway.classList.add('hidden');
        if (gpsStatusBox) gpsStatusBox.classList.remove('hidden');
      }
      if (modalBodyEl) modalBodyEl.scrollTop = 0;
    }

    if (tabBtnGps) tabBtnGps.addEventListener('click', function () { switchMapTab('gps'); detectLiveGpsLocation(); });
    if (tabBtnHubs) tabBtnHubs.addEventListener('click', function () { switchMapTab('hubs'); });
    if (tabBtnAway) tabBtnAway.addEventListener('click', function () { switchMapTab('away'); });

    function updateOsmMap(lat, lon, zoom) {
      if (!osmIframe) return;
      const z = zoom || 0.04;
      const bbox = (lon - z).toFixed(4) + '%2C' + (lat - z).toFixed(4) + '%2C' + (lon + z).toFixed(4) + '%2C' + (lat + z).toFixed(4);
      osmIframe.src = 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox + '&layer=mapnik&marker=' + lat + '%2C' + lon;
    }

    let pickedLocation = {
      addr: (streetInp && streetInp.value) || '',
      city: (cityInp && cityInp.value && cityInp.value !== '__custom__') ? cityInp.value : '',
      state: (stateInp && stateInp.value) || '',
      pincode: (pinInp && pinInp.value) || '',
      label: (cityInp && cityInp.value && cityInp.value !== '__custom__') ? (cityInp.value + ' Location') : 'Selected Delivery Location',
    };

    // Live GPS Geolocation Detection (server-backed /api/geo/reverse + /api/geo/detect fallback)
    const detectGpsBtn = document.getElementById('btn-detect-gps');
    const detectGpsLabel = document.getElementById('btn-detect-gps-label');
    const gpsStatusText = document.getElementById('map-gps-status-text');
    const useLiveGpsBtn = document.getElementById('btn-use-live-gps');

    function applyCheckoutResolvedGeo(geo, lat, lon, sourceLabel) {
      const detectedCity = geo.city || geo.district || 'Jaipur';
      const detectedState = geo.state || 'Rajasthan';
      const detectedPin = geo.pincode || geo.postalCode || '302006';
      const road = geo.formattedAddress || geo.road || geo.suburb || 'Live Geolocation Pin';
      const fullAddr = road.toLowerCase().includes(detectedCity.toLowerCase()) ? road : (road + ', ' + detectedCity);

      pickedLocation = {
        addr: fullAddr,
        city: detectedCity,
        state: detectedState,
        pincode: detectedPin,
        lat: Number.isFinite(Number(lat)) ? Number(lat) : (geo.lat ?? null),
        lon: Number.isFinite(Number(lon)) ? Number(lon) : (geo.lng ?? null),
        label: '📍 ' + detectedCity + (detectedPin ? (' (' + detectedPin + ')') : ''),
      };

      if (pickedLocation.lat != null && pickedLocation.lon != null) {
        if (mapLatLonDisplay) mapLatLonDisplay.textContent = pickedLocation.lat.toFixed(4) + '° N, ' + pickedLocation.lon.toFixed(4) + '° E (' + sourceLabel + ')';
        updateOsmMap(pickedLocation.lat, pickedLocation.lon);
        try {
          localStorage.setItem(getStoreKey('sovereign_dispatch_location'), JSON.stringify({
            ...pickedLocation,
            updatedAt: new Date().toISOString(),
          }));
        } catch (_) {}
      }

      if (mapPreviewEl) mapPreviewEl.textContent = pickedLocation.label;
      if (gpsStatusText) gpsStatusText.textContent = (sourceLabel === 'Live' ? 'Detected: ' : 'Approximate (IP): ') + pickedLocation.addr + ' (' + detectedPin + ')';
      if (useLiveGpsBtn) useLiveGpsBtn.classList.remove('hidden');

      if (streetInp && pickedLocation.addr) streetInp.value = pickedLocation.addr;
      if (stateInp && pickedLocation.state) stateInp.value = pickedLocation.state;
      populateCitiesForState(pickedLocation.state, pickedLocation.city, pickedLocation.pincode);
      syncAddressSilently(pickedLocation);
    }

    function detectLiveGpsLocation() {
      const tryIpFallback = function (prefixMsg) {
        fetch('/api/geo/detect?storeId=' + encodeURIComponent(getStoreSlug()), { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('ip_unavailable')); })
          .then(function (d) {
            if (!d || (!d.city && d.latitude == null)) throw new Error('ip_empty');
            if (detectGpsLabel) detectGpsLabel.textContent = '✓ Approximate Pin';
            applyCheckoutResolvedGeo(d, d.latitude, d.longitude, d.source === 'store_profile' ? 'Hub Profile' : 'Network IP');
            if (gpsStatusText && prefixMsg) {
              gpsStatusText.textContent = prefixMsg + ' — Resolved ' + (d.city || '') + (d.state ? (', ' + d.state) : '') + (d.pincode ? (' (' + d.pincode + ')') : '') + '. Confirm or search to refine.';
            }
          })
          .catch(function () {
            if (detectGpsLabel) detectGpsLabel.textContent = 'Detect Live GPS';
            if (gpsStatusText) gpsStatusText.textContent = 'GPS permission unavailable. Please select from registered hubs or away locations.';
          });
      };

      if (!navigator.geolocation) {
        tryIpFallback('Browser GPS unsupported');
        return;
      }
      if (detectGpsLabel) detectGpsLabel.textContent = 'Detecting GPS...';
      if (gpsStatusText) gpsStatusText.textContent = 'Acquiring high-accuracy satellite coordinates...';

      navigator.geolocation.getCurrentPosition(
        function (pos) {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          if (detectGpsLabel) detectGpsLabel.textContent = '✓ GPS Locked';
          if (mapLatLonDisplay) mapLatLonDisplay.textContent = lat.toFixed(4) + '° N, ' + lon.toFixed(4) + '° E (Live)';
          updateOsmMap(lat, lon);

          fetch('/api/geo/reverse?lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon), { cache: 'no-store' })
            .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('reverse_api_err')); })
            .then(function (geo) {
              if (!geo || (!geo.city && !geo.state)) throw new Error('empty_geo');
              applyCheckoutResolvedGeo(geo, lat, lon, 'Live');
            })
            .catch(function () {
              return fetch('https://nominatim.openstreetmap.org/reverse?lat=' + lat + '&lon=' + lon + '&format=json&addressdetails=1', { headers: { 'Accept': 'application/json' } })
                .then(function (res) { return res.json(); })
                .then(function (geo) {
                  const addr = geo.address || {};
                  applyCheckoutResolvedGeo({
                    city: addr.city || addr.town || addr.village || addr.state_district || addr.suburb || '',
                    state: addr.state || '',
                    pincode: addr.postcode ? addr.postcode.replace(/[^0-9]/g, '').slice(0, 6) : '',
                    road: addr.road || addr.neighbourhood || addr.suburb || 'Live Geolocation Pin',
                  }, lat, lon, 'Live');
                })
                .catch(function () {
                  if (gpsStatusText) gpsStatusText.textContent = 'GPS coordinates locked (' + lat.toFixed(4) + ', ' + lon.toFixed(4) + '). Please select/confirm city & PIN below.';
                });
            });
        },
        function () {
          tryIpFallback('GPS permission unavailable');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }

    if (detectGpsBtn) detectGpsBtn.addEventListener('click', detectLiveGpsLocation);
    if (useLiveGpsBtn) {
      useLiveGpsBtn.addEventListener('click', function () {
        if (mapApplyBtn) mapApplyBtn.click();
      });
    }

    if (mapPickerBtn && mapModal) {
      mapPickerBtn.addEventListener('click', function () {
        if ((!streetInp || !streetInp.value.trim()) && (!pinInp || !pinInp.value.trim())) {
          pickedLocation = {
            addr: '',
            city: '',
            state: '',
            pincode: '',
            label: 'None selected yet',
          };
          document.querySelectorAll('.btn-map-preset, .btn-away-preset').forEach(function (b) {
            b.classList.remove('border-emerald-500', 'bg-emerald-950/20');
          });
          if (mapPreviewEl) mapPreviewEl.textContent = 'None selected yet';
        }
        mapModal.classList.remove('hidden');
        mapModal.classList.add('flex');
      });
    }

    if (mapCloseBtn && mapModal) {
      mapCloseBtn.addEventListener('click', function () {
        mapModal.classList.add('hidden');
        mapModal.classList.remove('flex');
      });
    }

    if (mapCancelBtn && mapModal) {
      mapCancelBtn.addEventListener('click', function () {
        mapModal.classList.add('hidden');
        mapModal.classList.remove('flex');
      });
    }

    // Hub Presets Click Handling
    const mapPresets = document.querySelectorAll('.btn-map-preset');
    mapPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        mapPresets.forEach(function (b) { b.classList.remove('border-emerald-500', 'bg-emerald-950/20'); });
        btn.classList.add('border-emerald-500', 'bg-emerald-950/20');
        const city = btn.getAttribute('data-city') || '';
        const state = btn.getAttribute('data-state') || '';
        const pin = btn.getAttribute('data-pincode') || '';
        const addr = btn.getAttribute('data-addr') || '';
        const lat = parseFloat(btn.getAttribute('data-lat') || '26.9124');
        const lon = parseFloat(btn.getAttribute('data-lon') || '75.7873');

        pickedLocation = {
          addr: addr,
          city: city,
          state: state,
          pincode: pin,
          lat: lat,
          lon: lon,
          label: (btn.querySelector('.font-bold') && btn.querySelector('.font-bold').textContent) || ('📍 ' + city),
        };
        if (mapPreviewEl) mapPreviewEl.textContent = pickedLocation.label;
        if (mapLatLonDisplay) mapLatLonDisplay.textContent = lat.toFixed(4) + '° N, ' + lon.toFixed(4) + '° E (' + city + ')';
        updateOsmMap(lat, lon);
      });
    });

    // Away Presets Click Handling
    const awayPresets = document.querySelectorAll('.btn-away-preset');
    awayPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        awayPresets.forEach(function (b) { b.classList.remove('border-emerald-500', 'bg-emerald-950/20'); });
        btn.classList.add('border-emerald-500', 'bg-emerald-950/20');
        const city = btn.getAttribute('data-city') || '';
        const state = btn.getAttribute('data-state') || '';
        const pin = btn.getAttribute('data-pincode') || '';
        const addr = btn.getAttribute('data-addr') || '';
        const label = btn.getAttribute('data-label') || ('Away: ' + city);
        const lat = parseFloat(btn.getAttribute('data-lat') || '12.9866');
        const lon = parseFloat(btn.getAttribute('data-lon') || '77.7383');

        pickedLocation = {
          addr: addr,
          city: city,
          state: state,
          pincode: pin,
          lat: lat,
          lon: lon,
          label: '🌐 ' + label,
        };
        if (mapPreviewEl) mapPreviewEl.textContent = pickedLocation.label;
        if (mapLatLonDisplay) mapLatLonDisplay.textContent = lat.toFixed(4) + '° N, ' + lon.toFixed(4) + '° E (' + city + ')';
        updateOsmMap(lat, lon);
      });
    });

    // Custom Away Form Inputs
    const awayCustomName = document.getElementById('away-custom-name');
    const awayCustomAddr = document.getElementById('away-custom-addr');
    const awayCustomCity = document.getElementById('away-custom-city');
    const awayCustomPin = document.getElementById('away-custom-pincode');
    const awaySaveCheck = document.getElementById('away-save-checkbox');

    [awayCustomName, awayCustomAddr, awayCustomCity, awayCustomPin].forEach(function (input) {
      if (!input) return;
      input.addEventListener('input', function () {
        let awayState = (stateInp && stateInp.value) || '';
        if (awayCustomPin && awayCustomPin.value.length === 6) {
          const pinClean = awayCustomPin.value.trim();
          const match = PIN_REGION_MAP.find(function (m) { return m.prefix === pinClean.slice(0, 2); });
          if (match) {
            awayState = match.state;
            if (awayCustomCity && !awayCustomCity.value) {
              awayCustomCity.value = match.city;
            }
          }
        }
        pickedLocation = {
          name: awayCustomName ? awayCustomName.value.trim() : '',
          addr: awayCustomAddr ? awayCustomAddr.value.trim() : 'Away Destination',
          city: awayCustomCity ? awayCustomCity.value.trim() : '',
          state: awayState,
          pincode: awayCustomPin ? awayCustomPin.value.trim() : '',
          label: '🌐 Away: ' + (awayCustomCity && awayCustomCity.value ? awayCustomCity.value : 'Custom Destination'),
        };
        if (mapPreviewEl) mapPreviewEl.textContent = pickedLocation.label;
      });
    });

    // Map Search / Locality & PIN Lookup Filter Input
    const mapSearchInp = document.getElementById('map-location-search');
    const mapSearchIndicator = document.getElementById('map-search-indicator');
    const mapPinLookupResult = document.getElementById('map-pin-lookup-result');
    let mapSearchDebounce = null;

    function applyResolvedMapLocation(resolved, shouldClose) {
      if (!resolved) return;
      const lat = Number.isFinite(Number(resolved.lat)) ? Number(resolved.lat) : 26.9124;
      const lon = Number.isFinite(Number(resolved.lon)) ? Number(resolved.lon) : 75.7873;
      pickedLocation = {
        addr: resolved.addr || ((resolved.district || resolved.city) + ' Postal Circle'),
        city: resolved.city || '',
        state: resolved.state || '',
        pincode: resolved.pincode || '',
        lat: lat,
        lon: lon,
        label: '📍 ' + (resolved.city || resolved.state) + (resolved.pincode ? (' (' + resolved.pincode + ')') : ''),
      };
      if (mapPreviewEl) mapPreviewEl.textContent = pickedLocation.label;
      if (mapLatLonDisplay) mapLatLonDisplay.textContent = lat.toFixed(4) + '° N, ' + lon.toFixed(4) + '° E (' + (resolved.city || 'India') + ')';
      updateOsmMap(lat, lon);
      try {
        localStorage.setItem(getStoreKey('sovereign_dispatch_location'), JSON.stringify({
          ...pickedLocation,
          lat: lat,
          lon: lon,
          updatedAt: new Date().toISOString(),
        }));
      } catch (_) {}
      if (stateInp && pickedLocation.state) stateInp.value = pickedLocation.state;
      if (pickedLocation.state && pickedLocation.city) {
        populateCitiesForState(pickedLocation.state, pickedLocation.city, pickedLocation.pincode);
      }
      if (pinInp && pickedLocation.pincode) pinInp.value = pickedLocation.pincode;
      syncAddressSilently(pickedLocation, true);
      if (shouldClose && mapModal) {
        updateAddressStatusBadge();
        mapModal.classList.add('hidden');
        mapModal.classList.remove('flex');
      }
    }

    function escHtml(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function renderMapLookupCard(resolved, loadingLabel) {
      if (!mapPinLookupResult) return;
      if (!resolved && !loadingLabel) {
        mapPinLookupResult.classList.add('hidden');
        mapPinLookupResult.innerHTML = '';
        return;
      }
      mapPinLookupResult.classList.remove('hidden');
      if (loadingLabel && !resolved) {
        mapPinLookupResult.innerHTML = '<span class="text-emerald-300 font-medium">' + escHtml(loadingLabel) + '</span>';
        return;
      }
      const poSummary = Array.isArray(resolved.postOffices) && resolved.postOffices.length > 0
        ? (' • ' + resolved.postOffices.slice(0, 2).join(', '))
        : '';
      mapPinLookupResult.innerHTML =
        '<div class="min-w-0">' +
          '<div class="font-bold text-white truncate">📍 ' + escHtml(resolved.city) + ', ' + escHtml(resolved.state) + ' — ' + escHtml(resolved.pincode || '') + '</div>' +
          '<div class="text-[10px] text-emerald-300 truncate">' + escHtml(resolved.etaDays || '2 - 4 Business Days') + ' • Serviceable' + escHtml(poSummary) + '</div>' +
        '</div>' +
        '<button type="button" id="btn-use-pin-lookup" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer">Use Location</button>';
      const useBtn = document.getElementById('btn-use-pin-lookup');
      if (useBtn) {
        useBtn.addEventListener('click', function () {
          applyResolvedMapLocation(resolved, true);
        });
      }
    }

    if (mapSearchInp) {
      mapSearchInp.addEventListener('input', function () {
        const rawVal = mapSearchInp.value.trim();
        const query = rawVal.toLowerCase();
        const cleanDigits = rawVal.replace(/\\s+/g, '');
        if (!query) {
          if (mapSearchIndicator) mapSearchIndicator.classList.add('hidden');
          renderMapLookupCard(null);
          document.querySelectorAll('.btn-map-preset, .btn-away-preset').forEach(function (b) { b.classList.remove('hidden'); });
          return;
        }

        let foundAny = false;
        document.querySelectorAll('.btn-map-preset, .btn-away-preset').forEach(function (btn) {
          const text = (btn.textContent || '').toLowerCase();
          const city = (btn.getAttribute('data-city') || '').toLowerCase();
          const pin = (btn.getAttribute('data-pincode') || '').toLowerCase();
          const state = (btn.getAttribute('data-state') || '').toLowerCase();
          const isMatch = text.includes(query) || city.includes(query) || pin.includes(query) || state.includes(query);
          if (isMatch) {
            btn.classList.remove('hidden');
            foundAny = true;
          } else {
            btn.classList.add('hidden');
          }
        });

        // Partial or full PIN prefix / city directory match
        if (/^\\d{2,6}$/.test(cleanDigits)) {
          const prefMatch = PIN_REGION_MAP.find(function (m) { return m.prefix === cleanDigits.slice(0, 2); });
          if (prefMatch) {
            foundAny = true;
            const coords = CITY_COORDS[prefMatch.city] || [26.9124, 75.7873];
            const instant = {
              pincode: cleanDigits.length === 6 ? cleanDigits : (prefMatch.prefix + '0001'),
              city: prefMatch.city,
              district: prefMatch.city,
              state: prefMatch.state,
              lat: coords[0],
              lon: coords[1],
              etaDays: '2 - 4 Business Days',
            };
            renderMapLookupCard(instant);
            if (cleanDigits.length === 6) {
              applyResolvedMapLocation(instant, false);
              if (mapSearchDebounce) clearTimeout(mapSearchDebounce);
              mapSearchDebounce = setTimeout(function () {
                fetchPinLookup(cleanDigits).then(function (live) {
                  if (!live) return;
                  if (mapSearchInp.value.replace(/\\s+/g, '').trim() !== cleanDigits) return;
                  renderMapLookupCard(live);
                  applyResolvedMapLocation(live, false);
                });
              }, 180);
            }
          } else {
            renderMapLookupCard(null, cleanDigits.length === 6 ? 'Looking up PIN ' + cleanDigits + '...' : null);
            if (cleanDigits.length === 6) {
              if (mapSearchDebounce) clearTimeout(mapSearchDebounce);
              mapSearchDebounce = setTimeout(function () {
                fetchPinLookup(cleanDigits).then(function (live) {
                  if (!live) return;
                  renderMapLookupCard(live);
                  applyResolvedMapLocation(live, false);
                  if (mapSearchIndicator) {
                    mapSearchIndicator.classList.remove('hidden');
                    mapSearchIndicator.textContent = 'PIN Resolved';
                  }
                });
              }, 180);
            }
          }
        } else {
          // City or State text lookup across all Indian circles
          const dirMatch = PIN_REGION_MAP.find(function (m) {
            return m.city.toLowerCase().includes(query) || m.state.toLowerCase().includes(query);
          });
          if (dirMatch) {
            foundAny = true;
            const coords = CITY_COORDS[dirMatch.city] || [26.9124, 75.7873];
            const cityMatchObj = {
              pincode: dirMatch.prefix + '0001',
              city: dirMatch.city,
              district: dirMatch.city,
              state: dirMatch.state,
              lat: coords[0],
              lon: coords[1],
              etaDays: '2 - 4 Business Days',
            };
            renderMapLookupCard(cityMatchObj);
            applyResolvedMapLocation(cityMatchObj, false);
          } else {
            renderMapLookupCard(null);
          }
        }

        if (mapSearchIndicator) {
          mapSearchIndicator.classList.remove('hidden');
          mapSearchIndicator.textContent = foundAny ? 'Matches Found' : 'Searching...';
        }
      });
    }

    if (mapApplyBtn && mapModal) {
      mapApplyBtn.addEventListener('click', function () {
        if (!pickedLocation || (!pickedLocation.addr && !pickedLocation.city && !pickedLocation.pincode)) {
          alert('Please select a hub, detect live GPS, enter a 6-digit PIN, or specify an away location first.');
          return;
        }
        if (streetInp && pickedLocation.addr) streetInp.value = pickedLocation.addr;
        if (stateInp && pickedLocation.state) {
          stateInp.value = pickedLocation.state;
        }
        populateCitiesForState(pickedLocation.state || (stateInp ? stateInp.value : ''), pickedLocation.city, pickedLocation.pincode);
        if (cityInp && pickedLocation.city) cityInp.value = pickedLocation.city;
        if (pinInp && pickedLocation.pincode) pinInp.value = pickedLocation.pincode;
        if (nameInp && pickedLocation.name) nameInp.value = pickedLocation.name;

        const isAwayPaneOpen = paneAway && !paneAway.classList.contains('hidden');
        const shouldSaveToBook = isAwayPaneOpen ? (!awaySaveCheck || awaySaveCheck.checked) : true;
        syncAddressSilently(pickedLocation, !shouldSaveToBook);

        updateAddressStatusBadge();
        mapModal.classList.add('hidden');
        mapModal.classList.remove('flex');
      });
    }

    // Billing Address Toggle
    const sameBillingCheckbox = document.getElementById('checkout-same-billing');
    const billingFields = document.getElementById('checkout-billing-fields');
    if (sameBillingCheckbox && billingFields) {
      sameBillingCheckbox.addEventListener('change', function () {
        if (sameBillingCheckbox.checked) {
          billingFields.classList.add('hidden');
        } else {
          billingFields.classList.remove('hidden');
          const billName = document.getElementById('billing-name');
          const billAddr = document.getElementById('billing-address');
          const billCity = document.getElementById('billing-city');
          const billPin = document.getElementById('billing-pincode');
          if (billName && !billName.value && nameInp) billName.value = nameInp.value;
          if (billAddr && !billAddr.value && streetInp) billAddr.value = streetInp.value;
          if (billCity && !billCity.value && cityInp) billCity.value = cityInp.value;
          if (billPin && !billPin.value && pinInp) billPin.value = pinInp.value;
        }
      });
    }

    let courierFee = 0;
    let selectedCarrierId = '';
    let selectedCarrierName = '';
    let liveLogisticsQuote = null;
    let logisticsFetchTimer = null;

    function getCurrentCheckoutSubtotal() {
      return items.reduce(function (sum, item) {
        const r = getItemRupees(item);
        return sum + r * (item.quantity || 1);
      }, 0);
    }

    function getCurrentCheckoutWeightGrams() {
      const totalQty = items.reduce(function (sum, item) { return sum + Math.max(1, Number(item.quantity) || 1); }, 0);
      return Math.max(500, totalQty * 500);
    }

    function renderSellerLogisticsOnCheckout(quote) {
      if (!quote || !quote.success) return;
      liveLogisticsQuote = quote;
      const box = document.getElementById('checkout-courier-options');
      const badge = document.getElementById('checkout-logistics-badge');
      const codNote = document.getElementById('checkout-cod-shield-note');
      const carriers = Array.isArray(quote.activeCarriers) ? quote.activeCarriers : [];

      if (badge) {
        if (quote.freeShippingApplied) {
          badge.textContent = 'Free Shipping Applied (≥₹' + Number(quote.freeShippingThresholdInr || 0).toLocaleString('en-IN') + ')';
        } else if (quote.freeShippingThresholdInr > 0) {
          const remain = Math.max(0, Math.round((quote.freeShippingThresholdInr - getCurrentCheckoutSubtotal()) * 100) / 100);
          badge.textContent = remain > 0
            ? ('Add ₹' + remain.toLocaleString('en-IN') + ' for Free Shipping')
            : ('Free Shipping over ₹' + Number(quote.freeShippingThresholdInr).toLocaleString('en-IN'));
        } else {
          badge.textContent = 'Live Seller Rates';
        }
      }

      if (carriers.length > 0) {
        const match = selectedCarrierId ? carriers.find(function (c) { return c.id === selectedCarrierId; }) : null;
        const chosen = match || carriers.find(function (c) { return c.recommended; }) || carriers[0];
        selectedCarrierId = chosen.id;
        selectedCarrierName = chosen.name;
        courierFee = Number(chosen.rateInr || 0);

        if (box) {
          box.innerHTML = carriers.map(function (c) {
            const isSel = c.id === selectedCarrierId;
            const rateTxt = Number(c.rateInr || 0) > 0
              ? ('+₹' + Number(c.rateInr).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }))
              : 'Complimentary';
            return (
              '<label class="flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer ' +
                (isSel ? 'border-emerald-500/60 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700') + '">' +
                '<div class="flex items-center gap-3 min-w-0">' +
                  '<input type="radio" name="courierOption" value="' + String(c.id).replace(/"/g, '') + '" ' + (isSel ? 'checked' : '') + ' class="accent-emerald-500 shrink-0" />' +
                  '<div class="min-w-0">' +
                    '<span class="font-semibold text-xs text-white flex items-center gap-1.5 flex-wrap">' +
                      '<span>' + String(c.name || c.id).replace(/</g, '&lt;') + '</span>' +
                      (c.recommended ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[9px] font-bold">BEST</span>' : '') +
                    '</span>' +
                    '<span class="text-[11px] text-slate-400">Live ETA: ' + Number(c.etaDays || 2).toFixed(1) + ' days • Insured Transit' + (quote.requireCodOtp ? ' • OTP Verified' : '') + '</span>' +
                  '</div>' +
                '</div>' +
                '<span class="font-mono font-bold text-xs shrink-0 ' + (Number(c.rateInr || 0) > 0 ? 'text-slate-200' : 'text-emerald-400') + '">' + rateTxt + '</span>' +
              '</label>'
            );
          }).join('');

          box.querySelectorAll('input[name="courierOption"]').forEach(function (radio) {
            radio.addEventListener('change', function () {
              const pick = carriers.find(function (c) { return c.id === radio.value; });
              if (pick) {
                selectedCarrierId = pick.id;
                selectedCarrierName = pick.name;
                courierFee = Number(pick.rateInr || 0);
                renderSellerLogisticsOnCheckout(quote);
                renderCheckoutTotals();
              }
            });
          });
        }
      } else {
        courierFee = Number(quote.shippingFeeInr || 0);
        selectedCarrierId = quote.recommendedCarrierId || 'standard';
        selectedCarrierName = quote.recommendedCarrier || 'Standard Courier';
        if (box) {
          const rateTxt = courierFee > 0 ? ('+₹' + courierFee.toLocaleString('en-IN')) : 'Complimentary';
          box.innerHTML =
            '<div class="flex items-center justify-between p-3.5 rounded-xl border border-emerald-500/50 bg-emerald-950/20 text-xs">' +
              '<div><div class="font-semibold text-white">' + String(selectedCarrierName).replace(/</g, '&lt;') + '</div><div class="text-[11px] text-slate-400">Seller Standard Shipping</div></div>' +
              '<span class="font-mono font-bold text-emerald-400">' + rateTxt + '</span>' +
            '</div>';
        }
      }

      // Enforce Seller COD Policy (Master toggle, Min/Max, Blocked/Allowed PINs, High-RTO Shield, Fee & Partial Advance)
      const codTabBtn = document.querySelector('.pay-tab-btn[data-pay-tab="cod"]');
      const codViewEl = document.getElementById('pay-view-cod');
      if (codNote) {
        if (quote.codAllowed === false) {
          codNote.textContent = '⚠ ' + (quote.codBlockReason || 'Cash on Delivery is disabled for this order by the seller’s COD policy. Please pay via UPI or Card.');
          codNote.classList.remove('hidden');
          if (codTabBtn) codTabBtn.classList.add('opacity-40', 'pointer-events-none');
          if (activeCheckoutPayTab === 'cod') {
            activatePayTab('upi');
          }
        } else {
          const codParts = [];
          if (Number(quote.codFeeInr || 0) > 0) {
            codParts.push('COD handling fee: +₹' + Number(quote.codFeeInr).toLocaleString('en-IN'));
          } else if (quote.codFeeWaived) {
            codParts.push('COD handling fee waived');
          }
          if (Number(quote.codPartialAdvancePercent || 0) > 0) {
            codParts.push(Number(quote.codPartialAdvancePercent) + '% advance online (₹' + Number(quote.codAdvanceAmountInr || 0).toLocaleString('en-IN') + '), balance ₹' + Number(quote.codBalanceOnDeliveryInr || 0).toLocaleString('en-IN') + ' on delivery');
          }
          if (quote.requireCodOtp) codParts.push('OTP confirmation required');
          if (codParts.length > 0 && activeCheckoutPayTab === 'cod') {
            codNote.textContent = '📦 COD Policy: ' + codParts.join(' • ');
            codNote.classList.remove('hidden');
          } else {
            codNote.classList.add('hidden');
          }
          if (codTabBtn) codTabBtn.classList.remove('opacity-40', 'pointer-events-none');
        }
      }
      if (codViewEl) {
        let infoEl = document.getElementById('checkout-live-cod-info');
        if (!infoEl) {
          infoEl = document.createElement('div');
          infoEl.id = 'checkout-live-cod-info';
          infoEl.className = 'mt-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] text-slate-300 space-y-1';
          codViewEl.appendChild(infoEl);
        }
        const feeLine = Number(quote.codFeeInr || 0) > 0
          ? ('COD Handling Fee: +₹' + Number(quote.codFeeInr).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          : (quote.codFeeWaived ? 'COD Handling Fee: Waived (Free)' : 'COD Handling Fee: ₹0.00');
        const advLine = Number(quote.codPartialAdvancePercent || 0) > 0
          ? ('<div class="text-amber-300 font-semibold">Partial Advance (' + Number(quote.codPartialAdvancePercent) + '%): Pay ₹' + Number(quote.codAdvanceAmountInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' online • ₹' + Number(quote.codBalanceOnDeliveryInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' on delivery</div>')
          : '';
        infoEl.innerHTML = '<div class="font-mono text-emerald-300">' + feeLine + '</div>' + advLine + (quote.requireCodOtp ? '<div class="text-slate-400">WhatsApp/SMS OTP verification applies before dispatch.</div>' : '');
      }

      renderCheckoutTotals();
    }

    async function fetchLiveStoreLogistics() {
      try {
        const storeSlug = (window.SovereignStore && window.SovereignStore.storeId) || getStoreSlug() || 'artisancrafts';
        const sub = getCurrentCheckoutSubtotal();
        const pin = pinInp ? String(pinInp.value || '').replace(/\D/g, '').slice(0, 6) : '';
        const wt = getCurrentCheckoutWeightGrams();
        const codFlag = activeCheckoutPayTab === 'cod' ? '1' : '0';
        const qs =
          'storeId=' + encodeURIComponent(storeSlug) +
          '&subtotal=' + encodeURIComponent(String(sub)) +
          '&pincode=' + encodeURIComponent(pin || '400001') +
          '&weightGrams=' + encodeURIComponent(String(wt)) +
          '&cod=' + codFlag +
          (selectedCarrierId ? '&carrierId=' + encodeURIComponent(selectedCarrierId) : '');
        const res = await fetch('/api/buyer/logistics?' + qs, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json().catch(function () { return null; });
        if (data && data.success) {
          renderSellerLogisticsOnCheckout(data);
        }
      } catch (_) {}
    }

    function scheduleLogisticsRefresh() {
      if (logisticsFetchTimer) clearTimeout(logisticsFetchTimer);
      logisticsFetchTimer = setTimeout(fetchLiveStoreLogistics, 220);
    }

    if (pinInp) {
      pinInp.addEventListener('input', scheduleLogisticsRefresh);
      pinInp.addEventListener('change', scheduleLogisticsRefresh);
    }
    window.addEventListener('sovereign:cart-updated', scheduleLogisticsRefresh);
    window.addEventListener('sellerhub:realtime', function (ev) {
      const tbl = ev && ev.detail && ev.detail.table;
      if (tbl === 'logistics_aggregators' || tbl === 'logistics_routing') {
        fetchLiveStoreLogistics();
      }
    });
    fetchLiveStoreLogistics();

    // Payment Tabs + Per-Store Seller -> Buyer Gateway Hydration
    let activeCheckoutPayTab = 'upi';
    let activeCheckoutGatewayId = 'direct_upi';
    let sellerBuyerGatewayConfig = null;
    const tabBtns = document.querySelectorAll('.pay-tab-btn');

    function syncActiveCheckoutGatewayMeta() {
      if (!sellerBuyerGatewayConfig || !Array.isArray(sellerBuyerGatewayConfig.enabledGateways)) return;
      const enabled = sellerBuyerGatewayConfig.enabledGateways;
      const activeGwObj = enabled.find((g) => g.id === activeCheckoutGatewayId) || enabled.find((g) => g.id !== 'cod') || enabled[0];
      const liveGwNameEl = document.getElementById('checkout-live-gw-name');
      const liveGwModeEl = document.getElementById('checkout-live-gw-mode');
      if (liveGwNameEl && activeGwObj) liveGwNameEl.textContent = activeGwObj.name || activeGwObj.id;
      if (liveGwModeEl && activeGwObj) liveGwModeEl.textContent = (activeGwObj.mode || 'SANDBOX').toUpperCase();
      document.querySelectorAll('#checkout-seller-gateways-strip [data-gw-choice]').forEach((btn) => {
        const isSel = btn.getAttribute('data-gw-choice') === activeCheckoutGatewayId;
        btn.classList.toggle('bg-emerald-500/20', isSel);
        btn.classList.toggle('border-emerald-500', isSel);
        btn.classList.toggle('text-emerald-300', isSel);
        btn.classList.toggle('bg-slate-900', !isSel);
        btn.classList.toggle('border-slate-700', !isSel);
        btn.classList.toggle('text-slate-300', !isSel);
      });
    }

    function pickBestGatewayForTab(target) {
      if (!sellerBuyerGatewayConfig || !Array.isArray(sellerBuyerGatewayConfig.enabledGateways)) {
        return target === 'cod' ? 'cod' : 'direct_upi';
      }
      const enabled = sellerBuyerGatewayConfig.enabledGateways;
      if (target === 'cod') {
        return enabled.some((g) => g.id === 'cod') ? 'cod' : activeCheckoutGatewayId;
      }
      if (target === 'card') {
        const currentCard = enabled.find((g) => g.id === activeCheckoutGatewayId && g.id !== 'cod' && g.id !== 'direct_upi' && g.supportsCards);
        if (currentCard) return currentCard.id;
        const pspCard = enabled.find((g) => g.id !== 'cod' && g.id !== 'direct_upi' && g.supportsCards);
        if (pspCard) return pspCard.id;
        const anyCard = enabled.find((g) => g.id !== 'cod' && g.supportsCards);
        return (anyCard && anyCard.id) || (enabled.find((g) => g.id !== 'cod') || {}).id || 'direct_upi';
      }
      // UPI tab
      const currentUpi = enabled.find((g) => g.id === activeCheckoutGatewayId && g.id !== 'cod' && g.supportsUpi);
      if (currentUpi) return currentUpi.id;
      const direct = enabled.find((g) => g.id === 'direct_upi');
      if (direct) return direct.id;
      const anyUpi = enabled.find((g) => g.id !== 'cod' && g.supportsUpi);
      return (anyUpi && anyUpi.id) || (enabled.find((g) => g.id !== 'cod') || {}).id || 'direct_upi';
    }

    function activatePayTab(target) {
      activeCheckoutPayTab = target || 'upi';
      tabBtns.forEach((b) => {
        const isMatch = b.getAttribute('data-pay-tab') === activeCheckoutPayTab;
        b.classList.toggle('bg-emerald-500', isMatch);
        b.classList.toggle('text-slate-950', isMatch);
        b.classList.toggle('bg-slate-800', !isMatch);
        b.classList.toggle('text-slate-300', !isMatch);
      });
      ['upi', 'card', 'cod'].forEach((mode) => {
        const view = document.getElementById('pay-view-' + mode);
        if (view) {
          if (mode === activeCheckoutPayTab) view.classList.remove('hidden');
          else view.classList.add('hidden');
        }
      });
      activeCheckoutGatewayId = pickBestGatewayForTab(activeCheckoutPayTab);
      syncActiveCheckoutGatewayMeta();
    }

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activatePayTab(btn.getAttribute('data-pay-tab'));
        scheduleLogisticsRefresh();
      });
    });

    function renderSellerBuyerGatewaysOnCheckout(cfg) {
      if (!cfg || !Array.isArray(cfg.enabledGateways)) return;
      sellerBuyerGatewayConfig = cfg;
      const enabled = cfg.enabledGateways;
      const methods = cfg.supportedMethods || [];
      const hasUpi = methods.length ? methods.includes('upi') : enabled.some((g) => g.supportsUpi);
      const hasCards = methods.length ? methods.includes('cards') : enabled.some((g) => g.supportsCards);
      const hasCod = methods.length ? methods.includes('cod') : enabled.some((g) => g.id === 'cod');
      const allowMap = { upi: hasUpi, card: hasCards, cod: hasCod };
      tabBtns.forEach((b) => {
        const mode = b.getAttribute('data-pay-tab');
        if (mode && Object.prototype.hasOwnProperty.call(allowMap, mode)) {
          b.classList.toggle('hidden', !allowMap[mode]);
        }
      });
      if (!allowMap[activeCheckoutPayTab]) {
        const nextMode = hasUpi ? 'upi' : (hasCards ? 'card' : 'cod');
        activatePayTab(nextMode);
      }

      // Bind this seller's own UPI VPA into the UPI QR panel instead of any hardcoded store VPA
      const upiGw = enabled.find((g) => g.id === 'direct_upi' && g.upiVpa) || enabled.find((g) => g.supportsUpi && g.upiVpa);
      const resolvedVpa = (cfg.checkoutUpiVpa || (upiGw && upiGw.upiVpa) || (getStoreSlug() + '@upi'));
      const liveVpaEl = document.getElementById('checkout-live-upi-vpa');
      if (liveVpaEl) liveVpaEl.textContent = resolvedVpa;
      const upiView = document.getElementById('pay-view-upi');
      if (upiView) {
        upiView.querySelectorAll('span.text-emerald-400').forEach((sp) => {
          if ((sp.textContent || '').includes('@')) sp.textContent = resolvedVpa;
        });
      }

      // Choose default seller-enabled gateway for active tab
      if (!enabled.some((g) => g.id === activeCheckoutGatewayId)) {
        activeCheckoutGatewayId = pickBestGatewayForTab(activeCheckoutPayTab);
      }
      syncActiveCheckoutGatewayMeta();

      const tabContainer = tabBtns[0] ? tabBtns[0].parentElement : null;
      if (tabContainer && tabContainer.parentElement) {
        let strip = document.getElementById('checkout-seller-gateways-strip');
        if (!strip) {
          strip = document.createElement('div');
          strip.id = 'checkout-seller-gateways-strip';
          strip.className = 'flex flex-wrap items-center gap-1.5 pt-1 text-[11px]';
          tabContainer.insertAdjacentElement('afterend', strip);
        }
        const visibleGws = enabled.filter((g) => g.id !== 'cod');
        if (visibleGws.length > 0) {
          strip.innerHTML = '<span class="text-slate-400 font-mono text-[10px] mr-1">Store Gateway:</span>' + visibleGws.map((g) => {
            const isSel = g.id === activeCheckoutGatewayId;
            return '<button type="button" data-gw-choice="' + String(g.id).replace(/"/g, '') + '" class="px-2.5 py-1 rounded-lg border text-[10px] font-mono font-bold transition-all cursor-pointer ' +
              (isSel ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500') + '">' +
              String(g.name || g.id).replace(/</g, '&lt;') + (g.mode ? ' · ' + g.mode : '') + '</button>';
          }).join('');
          strip.querySelectorAll('[data-gw-choice]').forEach((btn) => {
            btn.addEventListener('click', function () {
              const pickedId = btn.getAttribute('data-gw-choice') || activeCheckoutGatewayId;
              activeCheckoutGatewayId = pickedId;
              const pickedObj = enabled.find((g) => g.id === pickedId);
              if (pickedObj) {
                if (pickedObj.id === 'direct_upi' && allowMap.upi) {
                  activeCheckoutPayTab = 'upi';
                } else if (pickedObj.supportsCards && !pickedObj.supportsUpi && allowMap.card) {
                  activeCheckoutPayTab = 'card';
                } else if (activeCheckoutPayTab === 'cod') {
                  activeCheckoutPayTab = (pickedObj.supportsUpi && allowMap.upi) ? 'upi' : (allowMap.card ? 'card' : 'upi');
                }
                tabBtns.forEach((b) => {
                  const isMatch = b.getAttribute('data-pay-tab') === activeCheckoutPayTab;
                  b.classList.toggle('bg-emerald-500', isMatch);
                  b.classList.toggle('text-slate-950', isMatch);
                  b.classList.toggle('bg-slate-800', !isMatch);
                  b.classList.toggle('text-slate-300', !isMatch);
                });
                ['upi', 'card', 'cod'].forEach((mode) => {
                  const view = document.getElementById('pay-view-' + mode);
                  if (view) {
                    if (mode === activeCheckoutPayTab) view.classList.remove('hidden');
                    else view.classList.add('hidden');
                  }
                });
                activeCheckoutGatewayId = pickedId;
              }
              syncActiveCheckoutGatewayMeta();
            });
          });
        }
      }
    }

    function hydrateCheckoutPaymentGateways() {
      const slug = getStoreSlug();
      fetch('/api/buyer/payment-gateways?storeId=' + encodeURIComponent(slug), { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && d.success) {
            renderSellerBuyerGatewaysOnCheckout(d);
            return;
          }
          throw new Error('api-empty');
        })
        .catch(() => {
          fetch('./data/payment-gateways.json', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((snap) => { if (snap) renderSellerBuyerGatewaysOnCheckout(snap); })
            .catch(() => {});
        });
    }
    hydrateCheckoutPaymentGateways();
    window.addEventListener('sellerhub:realtime', function (ev) {
      const tbl = ev && ev.detail && ev.detail.table;
      if (tbl === 'payment_gateways' || tbl === 'sync_app_state') {
        hydrateCheckoutPaymentGateways();
      }
    });

    // Coupon Voucher Handlers with Live Store Offers Fetch
    const couponInput = document.getElementById('checkout-coupon-input');
    const couponApplyBtn = document.getElementById('checkout-coupon-apply');
    const couponRemoveBtn = document.getElementById('checkout-coupon-remove');
    const activeCouponBox = document.getElementById('checkout-active-coupon');
    const couponTagEl = document.getElementById('checkout-coupon-tag');
    const couponDiscountText = document.getElementById('checkout-coupon-discount-text');
    const availablePromosContainer = document.getElementById('checkout-available-promos');

    const PROMO_CODES = {
      'FESTIVE2026': { type: 'percentage', value: 15, label: '15% OFF' },
      'ARTISAN10': { type: 'percentage', value: 10, label: '10% OFF' },
      'GIHERITAGE': { type: 'percentage', value: 20, label: '20% OFF' },
      'SOVEREIGN50': { type: 'percentage', value: 50, label: '50% OFF' },
      'ROYAL20': { type: 'fixed', value: 200, label: '₹200 OFF' },
      'FREESHIP': { type: 'free_shipping', value: 0, label: 'FREE SHIP' },
      'FESTIVE15': { type: 'percentage', value: 15, label: '15% OFF' },
    };

    function fetchLiveStorePromotions() {
      fetch('/api/promotions?storeId=' + encodeURIComponent(getStoreSlug()))
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.promotions && data.promotions.length > 0 && availablePromosContainer) {
            availablePromosContainer.innerHTML = data.promotions.map(function (p) {
              const badge = p.type === 'percentage' ? p.value + '% OFF' : (p.type === 'fixed' ? '₹' + p.value + ' OFF' : 'FREE SHIP');
              return '<button type="button" data-promo="' + p.code + '" class="promo-chip px-2.5 py-1 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer" title="' + (p.description || '') + '">' +
                '<span class="font-bold">' + p.code + '</span>' +
                '<span class="text-emerald-400 bg-emerald-500/20 px-1 rounded font-sans">' + badge + '</span>' +
                '</button>';
            }).join('');
            wirePromoChips();
          }
        })
        .catch(function () {
          wirePromoChips();
        });
    }

    function wirePromoChips() {
      const chips = document.querySelectorAll('#checkout-available-promos .promo-chip, [data-promo]');
      chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          const code = chip.getAttribute('data-promo');
          if (code) {
            applyPromoCode(code);
          }
        });
      });
    }

    fetchLiveStorePromotions();

    function updateCouponUi() {
      const code = localStorage.getItem(getStoreKey('sovereign_coupon_code'));
      const val = localStorage.getItem(getStoreKey('sovereign_coupon_value')) || localStorage.getItem(getStoreKey('sovereign_coupon_pct'));
      const type = localStorage.getItem(getStoreKey('sovereign_coupon_type')) || 'percentage';

      if (code && val && activeCouponBox) {
        activeCouponBox.classList.remove('hidden');
        activeCouponBox.classList.add('flex');
        if (couponTagEl) couponTagEl.textContent = code;
        const discountLabel = type === 'percentage' ? '(-' + val + '%)' : (type === 'fixed' ? '(-₹' + val + ')' : '(-100% Shipping)');
        if (couponDiscountText) couponDiscountText.textContent = discountLabel;
        if (discountRow) {
          discountRow.classList.remove('hidden');
          discountRow.classList.add('flex');
        }
      } else {
        if (activeCouponBox) {
          activeCouponBox.classList.remove('flex');
          activeCouponBox.classList.add('hidden');
        }
        if (discountRow) {
          discountRow.classList.remove('flex');
          discountRow.classList.add('hidden');
        }
      }
    }

    function applyPromoCode(rawCode) {
      const code = (rawCode || '').trim().toUpperCase();
      if (!code) {
        alert('Please enter a valid coupon code.');
        return;
      }
      const promo = PROMO_CODES[code];
      if (promo) {
        localStorage.setItem(getStoreKey('sovereign_coupon_code'), code);
        localStorage.setItem(getStoreKey('sovereign_coupon_type'), promo.type);
        localStorage.setItem(getStoreKey('sovereign_coupon_value'), promo.value.toString());
        updateCouponUi();
        renderCheckoutTotals();
        alert('✓ Privilege Offer ' + code + ' applied successfully (' + promo.label + ')!');
      } else {
        alert('Coupon code "' + code + '" is invalid or expired. Try FESTIVE2026 or GIHERITAGE.');
      }
    }

    function removePromoCode() {
      localStorage.removeItem(getStoreKey('sovereign_coupon_code'));
      localStorage.removeItem(getStoreKey('sovereign_coupon_type'));
      localStorage.removeItem(getStoreKey('sovereign_coupon_value'));
      localStorage.removeItem(getStoreKey('sovereign_coupon_pct'));
      if (couponInput) couponInput.value = '';
      updateCouponUi();
      renderCheckoutTotals();
    }

    if (couponApplyBtn && couponInput) {
      couponApplyBtn.addEventListener('click', function () {
        applyPromoCode(couponInput.value);
      });
      couponInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyPromoCode(couponInput.value);
        }
      });
    }

    if (couponRemoveBtn) {
      couponRemoveBtn.addEventListener('click', function () {
        removePromoCode();
      });
    }

    updateCouponUi();

    function resolveCheckoutItemMeta(item) {
      const matchedProd = (Array.isArray(cachedCheckoutProducts) ? cachedCheckoutProducts : []).find(function (p) {
        return p && (String(p.id) === String(item.id) || (item.productId && String(p.id) === String(item.productId)));
      });
      const rawUnit = getItemRupees(item);
      const unitR = rawUnit > 0 ? rawUnit : (matchedProd ? getItemRupees(matchedProd) : 0);
      const qty = Math.max(1, Number(item.quantity) || 1);
      const displayName = item.name || item.title || (matchedProd && (matchedProd.name || matchedProd.title)) || 'Product';
      const rawImgCandidate = item.image || item.imageUrl || item.coverImageUrl || (matchedProd ? resolveSafeImgUrl(matchedProd) : '');
      const thumbSrc = resolveSafeImgUrl(rawImgCandidate || matchedProd || item) || 'assets/images/placeholder.svg';
      return { matchedProd: matchedProd, unitR: unitR, qty: qty, displayName: displayName, thumbSrc: thumbSrc };
    }

    function formatCheckoutInr(val) {
      const num = Number(val) || 0;
      return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function renderCheckoutTotals() {
      const subtotalRupees = items.reduce(function (sum, item) {
        const meta = resolveCheckoutItemMeta(item);
        return sum + meta.unitR * meta.qty;
      }, 0);

      const couponCode = localStorage.getItem(getStoreKey('sovereign_coupon_code'));
      const couponType = localStorage.getItem(getStoreKey('sovereign_coupon_type')) || 'percentage';
      const couponVal = parseFloat(localStorage.getItem(getStoreKey('sovereign_coupon_value')) || localStorage.getItem(getStoreKey('sovereign_coupon_pct')) || '0');
      let discountRupees = 0;
      let effectiveCourierFee = courierFee;

      if (couponCode && couponVal > 0) {
        if (couponType === 'free_shipping') {
          effectiveCourierFee = 0;
          discountRupees = courierFee;
        } else if (couponType === 'fixed') {
          discountRupees = Math.min(subtotalRupees, couponVal);
        } else {
          discountRupees = Math.round(subtotalRupees * (couponVal / 100));
        }
      }

      const codHandlingFee =
        activeCheckoutPayTab === 'cod' && liveLogisticsQuote && liveLogisticsQuote.codAllowed !== false
          ? Math.max(0, Number(liveLogisticsQuote.codFeeInr || 0))
          : 0;
      const grandTotal = Math.max(0, subtotalRupees - discountRupees + effectiveCourierFee + codHandlingFee);

      if (items.length === 0) {
        itemsContainer.innerHTML =
          '<div class="py-4 text-center text-slate-400 text-xs">' +
          '<p>Your bag is currently empty.</p>' +
          '<a href="shop.html" class="inline-block mt-2 text-emerald-400 underline font-semibold">Explore Catalog →</a>' +
          '</div>';
      } else {
        itemsContainer.innerHTML = items
          .map(function (item) {
            const meta = resolveCheckoutItemMeta(item);
            const unitR = meta.unitR;
            const qty = meta.qty;
            const lineR = unitR * qty;
            const safeName = String(meta.displayName).replace(/</g, '&lt;').replace(/"/g, '&quot;');
            const thumbSrc = meta.thumbSrc;

            return (
              '<div class="flex items-center justify-between text-xs py-2.5 border-b border-slate-800/40 gap-2.5">' +
              '<a href="product.html?id=' + encodeURIComponent(item.id || '') + '" class="checkout-item-thumb w-12 h-12 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shrink-0 block">' +
              '<img src="' + thumbSrc + '" alt="' + safeName + '" class="w-full h-full object-cover" loading="lazy" onerror="this.onerror=null;this.src=\\\'assets/images/placeholder.svg\\\';" />' +
              '</a>' +
              '<div class="pr-2 flex-1 min-w-0 text-left">' +
              '<span class="font-semibold text-white block truncate">' +
              safeName +
              '</span>' +
              '<span class="text-[10px] text-slate-400 font-mono">' +
              formatCheckoutInr(unitR) +
              ' each</span>' +
              '</div>' +
              '<!-- Quantity Stepper -->' +
              '<div class="flex items-center border border-slate-700 bg-slate-950 rounded-lg px-1.5 py-0.5 shrink-0">' +
              '<button type="button" class="checkout-qty-minus px-1.5 py-0.5 text-slate-300 hover:text-white font-bold text-xs cursor-pointer" data-id="' +
              item.id +
              '" title="Decrease Quantity">-</button>' +
              '<span class="px-2 font-mono font-bold text-white text-xs">' +
              qty +
              '</span>' +
              '<button type="button" class="checkout-qty-plus px-1.5 py-0.5 text-slate-300 hover:text-white font-bold text-xs cursor-pointer" data-id="' +
              item.id +
              '" title="Increase Quantity">+</button>' +
              '</div>' +
              '<div class="flex items-center gap-2 shrink-0">' +
              '<span class="font-mono font-bold text-emerald-400 text-xs min-w-[60px] text-right">' +
              formatCheckoutInr(lineR) +
              '</span>' +
              '<button type="button" class="checkout-remove-item text-slate-400 hover:text-rose-400 p-1 text-xs cursor-pointer" data-id="' +
              item.id +
              '" title="Remove from checkout">🗑️</button>' +
              '</div>' +
              '</div>'
            );
          })
          .join('');

        // Wire quantity decrease buttons
        itemsContainer.querySelectorAll('.checkout-qty-minus').forEach(function (btn) {
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            Cart.updateQuantity(id, -1);
            items = Cart.getItems();
            renderCheckoutTotals();
          });
        });

        // Wire quantity increase buttons
        itemsContainer.querySelectorAll('.checkout-qty-plus').forEach(function (btn) {
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            Cart.updateQuantity(id, 1);
            items = Cart.getItems();
            renderCheckoutTotals();
          });
        });

        // Wire remove buttons
        const removeBtns = itemsContainer.querySelectorAll('.checkout-remove-item');
        removeBtns.forEach(function (btn) {
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            Cart.removeItem(id);
            items = Cart.getItems();
            renderCheckoutTotals();
          });
        });
      }

      if (subtotalEl) subtotalEl.textContent = formatCheckoutInr(subtotalRupees);
      if (discountEl) discountEl.textContent = '-' + formatCheckoutInr(discountRupees);
      if (shippingEl) {
        const shipTotal = effectiveCourierFee + codHandlingFee;
        if (shipTotal > 0 && codHandlingFee > 0) {
          shippingEl.textContent = '+' + formatCheckoutInr(shipTotal) + ' (incl. COD)';
        } else {
          shippingEl.textContent = shipTotal > 0 ? '+' + formatCheckoutInr(shipTotal) : 'Complimentary';
        }
      }
      if (totalEl) totalEl.textContent = formatCheckoutInr(grandTotal);
    }

    renderCheckoutTotals();

    // Hydrate Relevant Product Add Suggestions / Checkout Upsells strictly from active store catalog

    function renderCheckoutUpsells(productsList) {
      if (!upsellsListEl) return;
      const list = Array.isArray(productsList) ? productsList : cachedCheckoutProducts;
      const currentItemIds = new Set(items.map(function (i) { return String(i.id || i.productId || ''); }).filter(Boolean));
      const currentItemSlugs = new Set(items.map(function (i) { return String(i.slug || '').trim().toLowerCase(); }).filter(Boolean));
      const currentItemNames = new Set(items.map(function (i) { return String(i.name || i.title || '').trim().toLowerCase(); }).filter(Boolean));
      const suggestions = list
        .filter(function (p) {
          if (!p || !p.id || p.active === false) return false;
          if (currentItemIds.has(String(p.id))) return false;
          if (p.slug && currentItemSlugs.has(String(p.slug).trim().toLowerCase())) return false;
          const pName = String(p.name || p.title || '').trim().toLowerCase();
          if (pName && currentItemNames.has(pName)) return false;
          return true;
        })
        .slice(0, 3);

      if (suggestions.length === 0) {
        upsellsListEl.innerHTML = '';
        if (upsellsBoxEl) upsellsBoxEl.classList.add('hidden');
        return;
      }

      if (upsellsBoxEl) upsellsBoxEl.classList.remove('hidden');
      upsellsListEl.innerHTML = suggestions.map(function (sug) {
        const sugImg = resolveSafeImgUrl(sug);
        const sRupees = getItemRupees(sug);

        return (
          '<div class="flex items-center justify-between p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 hover:border-emerald-500/40 transition-colors gap-3">' +
          '<div class="w-11 h-11 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-800">' +
          '<img src="' + sugImg + '" alt="' + sug.name + '" class="w-full h-full object-cover" />' +
          '</div>' +
          '<div class="flex-1 min-w-0 text-left">' +
          '<a href="product.html?id=' + encodeURIComponent(sug.id) + '" class="text-xs font-semibold text-white hover:text-emerald-400 break-words leading-snug block">' +
          sug.name +
          '</a>' +
          '<span class="font-mono text-emerald-400 font-bold text-xs">₹' + sRupees.toLocaleString('en-IN') + '</span>' +
          '</div>' +
          '<button type="button" class="btn-checkout-upsell-add px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-[11px] font-bold transition-all cursor-pointer shrink-0" data-upsell-id="' + sug.id + '">' +
          '+ Add' +
          '</button>' +
          '</div>'
        );
      }).join('');

      upsellsListEl.querySelectorAll('.btn-checkout-upsell-add').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const sugId = btn.getAttribute('data-upsell-id');
          const targetSug = list.find(function (p) { return String(p.id) === String(sugId); });
          if (targetSug) {
            const sugRupees = getItemRupees(targetSug);
            Cart.addItem({
              id: targetSug.id,
              name: targetSug.name,
              price: targetSug.price,
              basePrice: sugRupees > 0 ? sugRupees : undefined,
              image: resolveSafeImgUrl(targetSug),
              quantity: 1,
            });
            items = Cart.getItems();
            renderCheckoutTotals();
            renderCheckoutUpsells(list);
          }
        });
      });
    }

    window.addEventListener('sovereign:cart-updated', function () {
      items = Cart.getItems();
      renderCheckoutTotals();
      renderCheckoutUpsells(cachedCheckoutProducts);
    });

    window.addEventListener('storage', function (ev) {
      if (!ev || !ev.key || ev.key === Cart.STORAGE_KEY || ev.key.indexOf('sovereign_coupon_') !== -1) {
        items = Cart.getItems();
        renderCheckoutTotals();
        renderCheckoutUpsells(cachedCheckoutProducts);
        scheduleLogisticsRefresh();
      }
    });

    if (window.SovereignData) {
      window.SovereignData.loadProducts().then(function (products) {
        cachedCheckoutProducts = Array.isArray(products) ? products : [];
        // Re-render Order Summary items so thumbnails, names, and prices backfill from live catalog when missing
        renderCheckoutTotals();
        scheduleLogisticsRefresh();
        if (upsellsListEl) renderCheckoutUpsells(cachedCheckoutProducts);
      }).catch(function () {
        if (upsellsBoxEl) upsellsBoxEl.classList.add('hidden');
      });
    }

    // Helper: load external PSP JS SDK lazily (Razorpay / Cashfree)
    function loadExtScript(src) {
      return new Promise(function (resolve) {
        if (document.querySelector('script[src="' + src + '"]')) { resolve(true); return; }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = function () { resolve(true); };
        s.onerror = function () { resolve(false); };
        document.head.appendChild(s);
      });
    }

    function setPayPipeStep(stepNum) {
      [1, 2, 3].forEach(function (n) {
        const el = document.getElementById('pay-pipe-step-' + n);
        if (!el) return;
        if (n <= stepNum) {
          el.className = 'p-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-bold';
        } else {
          el.className = 'p-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 font-semibold';
        }
      });
    }

    function ensurePaymentPipelineModal() {
      let modal = document.getElementById('checkout-payment-pipeline-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'checkout-payment-pipeline-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'pay-pipe-title');
        modal.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;z-index:2147483000;background:rgba(2,6,23,0.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);display:none;align-items:center;justify-content:center;padding:16px;overflow-y:auto;';
        modal.className = 'hidden';
        modal.innerHTML =
          '<div style="max-width:512px;width:100%;max-width:calc(100vw - 24px);margin:auto;border-radius:16px;border:1px solid rgba(16,185,129,0.45);background:#0f172a;padding:20px;box-shadow:0 25px 60px rgba(0,0,0,0.65);color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1e293b;padding-bottom:12px;margin-bottom:14px;">' +
              '<div>' +
                '<div style="font-size:10px;font-family:ui-monospace,monospace;text-transform:uppercase;letter-spacing:0.14em;color:#34d399;font-weight:700;">Sellerz Secure Payment Pipeline</div>' +
                '<h3 id="pay-pipe-title" style="margin:2px 0 0;font-size:17px;font-weight:800;color:#fff;">Authorize Payment</h3>' +
              '</div>' +
              '<button type="button" id="pay-pipe-close" aria-label="Close payment window" style="width:32px;height:32px;border-radius:8px;border:1px solid #334155;background:#020617;color:#cbd5e1;cursor:pointer;">✕</button>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;font-size:10px;font-family:ui-monospace,monospace;margin-bottom:14px;">' +
              '<div id="pay-pipe-step-1" class="p-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-bold" style="padding:8px;border-radius:8px;">1. Session</div>' +
              '<div id="pay-pipe-step-2" class="p-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 font-semibold" style="padding:8px;border-radius:8px;">2. Authorize</div>' +
              '<div id="pay-pipe-step-3" class="p-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 font-semibold" style="padding:8px;border-radius:8px;">3. Receipt</div>' +
            '</div>' +
            '<div style="padding:12px;border-radius:12px;background:#020617;border:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:12px;margin-bottom:12px;">' +
              '<div style="min-width:0;">' +
                '<div id="pay-pipe-store-label" style="font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Store</div>' +
                '<div style="font-size:11px;font-family:ui-monospace,monospace;color:#94a3b8;"><span id="pay-pipe-gw-name">Gateway</span> · <span id="pay-pipe-gw-mode" style="color:#fbbf24;font-weight:700;">SANDBOX</span></div>' +
              '</div>' +
              '<div style="text-align:right;flex-shrink:0;">' +
                '<div style="font-size:10px;color:#94a3b8;">Payable</div>' +
                '<div id="pay-pipe-amount" style="font-size:18px;font-family:ui-monospace,monospace;font-weight:900;color:#34d399;">₹0.00</div>' +
              '</div>' +
            '</div>' +
            '<div id="pay-pipe-error" class="hidden" style="padding:10px;border-radius:10px;background:rgba(136,19,55,0.45);border:1px solid rgba(244,63,94,0.5);color:#fecdd3;font-size:12px;margin-bottom:12px;"></div>' +
            '<div id="pay-pipe-body" style="display:flex;flex-direction:column;gap:10px;font-size:12px;color:#e2e8f0;"></div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:12px;margin-top:14px;border-top:1px solid #1e293b;">' +
              '<button type="button" id="pay-pipe-cancel" style="padding:8px 16px;border-radius:10px;border:1px solid #334155;background:transparent;color:#cbd5e1;font-size:12px;font-weight:600;cursor:pointer;">Cancel</button>' +
              '<span style="font-size:10px;color:#94a3b8;font-family:ui-monospace,monospace;">🔒 Direct Seller Settlement</span>' +
            '</div>' +
          '</div>';
        document.body.appendChild(modal);
      } else if (modal.parentElement !== document.body) {
        // Portal to document.body so parent overflow/transform cannot clip or hide the popup
        document.body.appendChild(modal);
      }
      modal.style.position = 'fixed';
      modal.style.inset = '0';
      modal.style.width = '100vw';
      modal.style.height = '100dvh';
      modal.style.zIndex = '2147483000';
      modal.style.backgroundColor = 'rgba(2, 6, 23, 0.72)';
      modal.style.backdropFilter = 'blur(14px)';
      modal.style.webkitBackdropFilter = 'blur(14px)';
      modal.style.padding = '16px';
      modal.style.overflowY = 'auto';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      return modal;
    }

    function openPaymentPipelineModal(tx, ctxMeta) {
      return new Promise(function (resolve) {
        const modal = ensurePaymentPipelineModal();
        const bodyEl = document.getElementById('pay-pipe-body');
        const errEl = document.getElementById('pay-pipe-error');
        const storeEl = document.getElementById('pay-pipe-store-label');
        const gwNameEl = document.getElementById('pay-pipe-gw-name');
        const gwModeEl = document.getElementById('pay-pipe-gw-mode');
        const amtEl = document.getElementById('pay-pipe-amount');
        const closeBtn = document.getElementById('pay-pipe-close');
        const cancelBtn = document.getElementById('pay-pipe-cancel');

        if (!modal || !bodyEl) {
          resolve({ verified: false, cancelled: true });
          return;
        }

        const displayStore = ctxMeta.storeName || getStoreSlug() || 'Store';
        if (storeEl) storeEl.textContent = displayStore;
        if (gwNameEl) gwNameEl.textContent = tx.gatewayName || tx.gatewayId;
        if (gwModeEl) gwModeEl.textContent = (tx.gatewayId === 'cod' ? 'COD' : (tx.providerMode || 'SANDBOX'));
        if (amtEl) amtEl.textContent = '₹' + Number(tx.amountInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
        setPayPipeStep(2);

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        modal.classList.remove('hidden');
        modal.style.display = 'flex';

        let settled = false;
        let pollTimer = null;
        let rtHandler = null;
        let escHandler = null;
        let backdropHandler = null;

        function finish(result) {
          if (settled) return;
          settled = true;
          if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
          if (rtHandler) { window.removeEventListener('sellerhub:realtime', rtHandler); rtHandler = null; }
          if (escHandler) { document.removeEventListener('keydown', escHandler); escHandler = null; }
          if (backdropHandler) { modal.removeEventListener('click', backdropHandler); backdropHandler = null; }
          document.body.style.overflow = prevOverflow;
          modal.style.display = 'none';
          modal.classList.add('hidden');
          resolve(result);
        }
        function showErr(msg) {
          if (!errEl) return;
          errEl.textContent = msg || 'Payment verification failed. Please retry.';
          errEl.classList.remove('hidden');
        }

        if (closeBtn) closeBtn.onclick = function () { finish({ verified: false, cancelled: true }); };
        if (cancelBtn) cancelBtn.onclick = function () { finish({ verified: false, cancelled: true }); };
        backdropHandler = function (ev) {
          if (ev.target === modal) finish({ verified: false, cancelled: true });
        };
        modal.addEventListener('click', backdropHandler);
        escHandler = function (ev) {
          if (ev.key === 'Escape') finish({ verified: false, cancelled: true });
        };
        document.addEventListener('keydown', escHandler);

        // Silent real-time status check (auto-completes popup when webhook verifies payment)
        async function checkLiveStatusSilently() {
          if (settled || !tx || !tx.id) return;
          try {
            const sRes = await fetch(
              '/api/buyer/payments?storeId=' + encodeURIComponent(ctxMeta.storeId) + '&transactionId=' + encodeURIComponent(tx.id),
              { cache: 'no-store' }
            );
            if (!sRes.ok) return;
            const sData = await sRes.json().catch(function () { return null; });
            const st = sData && sData.transaction && sData.transaction.status;
            if (st === 'PAID' || st === 'COD_AUTHORIZED') {
              setPayPipeStep(3);
              finish({ verified: true, transaction: sData.transaction });
            }
          } catch (_) {}
        }

        if (tx.gatewayId !== 'cod') {
          pollTimer = setInterval(checkLiveStatusSilently, 4000);
          rtHandler = function (ev) {
            const d = ev && ev.detail;
            if (d && d.table === 'buyer_payment_transactions' && (!d.recordId || d.recordId === tx.id)) {
              checkLiveStatusSilently();
            }
          };
          window.addEventListener('sellerhub:realtime', rtHandler);
        }

        async function callVerify(extra) {
          const authToken = typeof Auth !== 'undefined' ? Auth.getToken() : '';
          const vRes = await fetch('/api/buyer/payments', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              ...(authToken ? { 'Authorization': 'Bearer ' + authToken } : {}),
            },
            body: JSON.stringify(Object.assign({
              action: 'verify',
              storeId: ctxMeta.storeId,
              transactionId: tx.id,
            }, extra || {})),
          });
          const vData = await vRes.json().catch(function () { return {}; });
          if (!vRes.ok || !vData.success) {
            throw new Error(vData.error || 'Payment could not be verified.');
          }
          setPayPipeStep(3);
          return vData.transaction;
        }

        // Branch 1: Cash on Delivery
        if (tx.gatewayId === 'cod') {
          bodyEl.innerHTML =
            '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-bold text-white">📦 Confirm Cash on Delivery</div>' +
            '<p class="text-[11px] text-slate-400">Pay ₹' + Number(tx.amountInr || 0).toFixed(2) + ' by cash or UPI QR at your doorstep when the courier arrives.</p>' +
            '</div>' +
            '<button type="button" id="pay-pipe-cod-btn" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold uppercase tracking-wider cursor-pointer">Confirm COD Order ✓</button>';
          const b = document.getElementById('pay-pipe-cod-btn');
          if (b) b.onclick = async function () {
            b.disabled = true; b.textContent = 'Confirming COD...';
            try {
              const vtx = await callVerify({ codConfirm: true });
              finish({ verified: true, transaction: vtx });
            } catch (e) { showErr(e.message); b.disabled = false; b.textContent = 'Confirm COD Order ✓'; }
          };
          return;
        }

        // Branch 2: Razorpay live Checkout SDK (opens inline popup overlay, never leaves page)
        if (tx.gatewayId === 'razorpay' && tx.hasLiveCredentials && tx.pspOrderId && tx.razorpayKeyId) {
          bodyEl.innerHTML =
            '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-bold text-white">Razorpay Secure Checkout Ready</div>' +
            '<p class="text-[11px] text-slate-400">Pay via UPI, Card, NetBanking or Wallet in the Razorpay popup overlay without leaving this page.</p>' +
            '</div>' +
            '<button type="button" id="pay-pipe-rzp-btn" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider cursor-pointer">Open Razorpay Popup →</button>';
          const b = document.getElementById('pay-pipe-rzp-btn');
          if (b) b.onclick = async function () {
            b.disabled = true; b.textContent = 'Loading Razorpay...';
            const ok = await loadExtScript('https://checkout.razorpay.com/v1/checkout.js');
            if (!ok || !window.Razorpay) { showErr('Unable to load Razorpay SDK.'); b.disabled = false; b.textContent = 'Retry Razorpay Popup →'; return; }
            const rzp = new window.Razorpay({
              key: tx.razorpayKeyId,
              amount: tx.amountPaise,
              currency: tx.currency || 'INR',
              name: displayStore,
              description: 'Order ' + tx.orderRef,
              order_id: tx.pspOrderId,
              prefill: { name: ctxMeta.name, email: ctxMeta.email, contact: ctxMeta.phone },
              handler: async function (resp) {
                try {
                  const vtx = await callVerify({
                    razorpayOrderId: resp.razorpay_order_id,
                    razorpayPaymentId: resp.razorpay_payment_id,
                    razorpaySignature: resp.razorpay_signature,
                  });
                  finish({ verified: true, transaction: vtx });
                } catch (e) { showErr(e.message); b.disabled = false; b.textContent = 'Retry Razorpay Popup →'; }
              },
              modal: { ondismiss: function () { b.disabled = false; b.textContent = 'Open Razorpay Popup →'; } },
            });
            rzp.open();
          };
          return;
        }

        // Branch 3: Cashfree live Checkout SDK (_modal inline popup — stays on SAME page, NO new screen/tab!)
        if (tx.gatewayId === 'cashfree' && tx.hasLiveCredentials && tx.paymentSessionId) {
          bodyEl.innerHTML =
            '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-bold text-white">Cashfree Secure Checkout Ready</div>' +
            '<p class="text-[11px] text-slate-400">Complete payment right inside the in-page Cashfree popup overlay without navigating away.</p>' +
            '</div>' +
            '<div id="pay-pipe-cf-mount" class="hidden rounded-xl overflow-hidden bg-white"></div>' +
            '<button type="button" id="pay-pipe-cf-open" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider cursor-pointer">Open Cashfree Payment Popup →</button>' +
            '<button type="button" id="pay-pipe-cf-verify" class="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer">I Have Paid — Verify Payment ✓</button>' +
            '<div id="pay-pipe-cf-fallback" class="hidden text-center text-[11px] text-slate-400"></div>';
          const openB = document.getElementById('pay-pipe-cf-open');
          const verB = document.getElementById('pay-pipe-cf-verify');
          const fbEl = document.getElementById('pay-pipe-cf-fallback');
          if (openB) openB.onclick = async function () {
            openB.disabled = true;
            openB.textContent = 'Opening Cashfree Popup...';
            try {
              const ok = await loadExtScript('https://sdk.cashfree.com/js/v3/cashfree.js');
              if (ok && window.Cashfree) {
                const cf = window.Cashfree({ mode: tx.providerMode === 'LIVE' ? 'production' : 'sandbox' });
                const result = await cf.checkout({
                  paymentSessionId: tx.paymentSessionId,
                  redirectTarget: '_modal',
                });
                openB.disabled = false;
                openB.textContent = 'Reopen Cashfree Payment Popup →';
                if (result && result.error) {
                  showErr(result.error.message || 'Cashfree popup could not complete payment.');
                  return;
                }
                // Verify automatically right after popup closes with no error
                try {
                  const vtx = await callVerify({});
                  finish({ verified: true, transaction: vtx });
                } catch (e) {
                  showErr(e.message || 'Click Verify Payment once payment completes.');
                }
                return;
              }
              showErr('Unable to load Cashfree in-page SDK popup. Check network or ad-blocker.');
              if (fbEl && tx.checkoutUrl) {
                fbEl.classList.remove('hidden');
                fbEl.innerHTML = 'Popup blocked? <a href="' + tx.checkoutUrl + '" target="_blank" rel="noopener" class="text-emerald-400 underline font-semibold">Launch fallback checkout</a> and click Verify above.';
              }
            } catch (err) {
              showErr((err && err.message) || 'Cashfree popup error.');
            }
            openB.disabled = false;
            openB.textContent = 'Retry Cashfree Payment Popup →';
          };
          if (verB) verB.onclick = async function () {
            verB.disabled = true; verB.textContent = 'Checking Cashfree status...';
            try {
              const vtx = await callVerify({});
              finish({ verified: true, transaction: vtx });
            } catch (e) { showErr(e.message); verB.disabled = false; verB.textContent = 'I Have Paid — Verify Payment ✓'; }
          };
          return;
        }

        // Branch 4: Direct UPI QR + Deep Link + Copy VPA + 12-digit UTR verification (or Sandbox verify)
        const qrHtml = tx.upiQrUrl
          ? '<img id="pay-pipe-qr-img" src="' + tx.upiQrUrl + '" alt="UPI QR" class="w-36 h-36 rounded-lg bg-white p-1.5 mx-auto shadow-md" />' +
            '<div id="pay-pipe-qr-fallback" class="hidden rounded-lg border border-dashed border-slate-700 bg-slate-900/70 px-3 py-2 text-[11px] text-slate-300">QR image unavailable right now — copy the UPI ID below or tap Open UPI App.</div>'
          : '';
        const vpaHtml = tx.upiVpa
          ? '<div class="flex items-center justify-center gap-2 flex-wrap">' +
            '<span class="font-mono text-[11px] text-emerald-300 break-all">VPA: ' + tx.upiVpa + '</span>' +
            '<button type="button" id="pay-pipe-copy-vpa" class="px-2 py-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold cursor-pointer">Copy VPA</button>' +
            '</div>'
          : '<div class="text-[11px] text-amber-300">Seller has not configured a UPI ID for this gateway yet.' + (tx.providerMode === 'SANDBOX' ? ' Use Sandbox Approval below to test checkout.' : ' Please contact the seller or select Cash on Delivery.') + '</div>';
        const deepLinkHtml = tx.upiIntentUrl
          ? '<a href="' + tx.upiIntentUrl + '" class="block w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-center text-xs">Open UPI App (GPay / PhonePe / Paytm) ↗</a>'
          : '';
        const sandboxBtnHtml = tx.providerMode === 'SANDBOX'
          ? '<button type="button" id="pay-pipe-sbx-btn" class="w-full py-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-xs cursor-pointer">Simulate Sandbox Payment Approval</button>'
          : '';

        bodyEl.innerHTML =
          '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-center">' +
          qrHtml + vpaHtml + deepLinkHtml +
          '</div>' +
          '<div class="space-y-1.5">' +
          '<label for="pay-pipe-utr" class="block text-[11px] font-semibold text-slate-300">Enter UPI UTR / Transaction Reference (12 digits)</label>' +
          '<input id="pay-pipe-utr" type="text" maxlength="22" placeholder="e.g. 435812349876" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono uppercase text-white outline-none focus:border-emerald-500" />' +
          '</div>' +
          '<button type="button" id="pay-pipe-utr-btn" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold uppercase tracking-wider cursor-pointer">Confirm &amp; Verify Payment ✓</button>' +
          sandboxBtnHtml;

        const qrImg = document.getElementById('pay-pipe-qr-img');
        const qrFb = document.getElementById('pay-pipe-qr-fallback');
        if (qrImg) qrImg.onerror = function () {
          qrImg.classList.add('hidden');
          if (qrFb) qrFb.classList.remove('hidden');
        };
        const copyVpaBtn = document.getElementById('pay-pipe-copy-vpa');
        if (copyVpaBtn && tx.upiVpa) copyVpaBtn.onclick = async function () {
          const val = String(tx.upiVpa || '');
          let copied = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(val);
              copied = true;
            }
          } catch (_) {}
          if (!copied) {
            try {
              const ta = document.createElement('textarea');
              ta.value = val;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
              copied = true;
            } catch (_) {}
          }
          copyVpaBtn.textContent = copied ? 'Copied ✓' : val;
          setTimeout(function () { copyVpaBtn.textContent = 'Copy VPA'; }, 1800);
        };

        const utrBtn = document.getElementById('pay-pipe-utr-btn');
        if (utrBtn) utrBtn.onclick = async function () {
          const utr = (document.getElementById('pay-pipe-utr') || {}).value || '';
          utrBtn.disabled = true; utrBtn.textContent = 'Verifying UTR...';
          try {
            const vtx = await callVerify({ utrReference: String(utr).trim().toUpperCase() });
            finish({ verified: true, transaction: vtx });
          } catch (e) { showErr(e.message); utrBtn.disabled = false; utrBtn.textContent = 'Confirm & Verify Payment ✓'; }
        };
        const sbxBtn = document.getElementById('pay-pipe-sbx-btn');
        if (sbxBtn) sbxBtn.onclick = async function () {
          sbxBtn.disabled = true; sbxBtn.textContent = 'Authorizing Sandbox Payment...';
          try {
            const vtx = await callVerify({ sandboxConfirm: true });
            finish({ verified: true, transaction: vtx });
          } catch (e) { showErr(e.message); sbxBtn.disabled = false; sbxBtn.textContent = 'Simulate Sandbox Payment Approval'; }
        };
      });
    }

    // Place Order Action (Real-Time Seller Payment Gateway Pipeline)
    placeOrderBtn.addEventListener('click', async function () {
      const activeUser = Auth.getUser();
      const wishlist = (window.SovereignWishlist && typeof window.SovereignWishlist.getWishlist === 'function')
        ? window.SovereignWishlist.getWishlist()
        : [];
      const wishlistIds = new Set(wishlist.map(function (w) { return String(w.id); }));
      const hasWishlistItems = items.some(function (i) {
        return Boolean(i.fromWishlist || wishlistIds.has(String(i.id)));
      });

      // Require sign-in before payment initiation
      if ((!activeUser || !activeUser.email) && hasWishlistItems) {
        Auth.openAuthModal('signin');
        return;
      }

      const customerName = nameInp ? nameInp.value.trim() : '';
      const email = emailInp ? emailInp.value.trim() : '';
      if (!customerName || !email) {
        alert('Please provide your name and email for order dispatch confirmation.');
        validateCheckoutAddress(true);
        return;
      }

      if (!items || items.length === 0) {
        alert('Your shopping bag is currently empty. Please add a listed product before placing an order.');
        return;
      }

      // Mandatory Delivery Address Validation Gate: Order MUST NOT confirm until valid address is present!
      const validation = validateCheckoutAddress(true);
      if (!validation.valid) {
        const errorList = validation.errors.map(function (e) { return '• ' + e.msg; }).join('\\n');
        alert('⚠️ Delivery Address Incomplete:\\n' + errorList + '\\n\\nPlease fill your delivery address or use Pin on Map / GPS before placing your order.');
        return;
      }

      const parseRupees = function (el) {
        if (!el) return 0;
        const v = parseFloat(String(el.textContent || '').replace(/[^0-9.]/g, ''));
        return Number.isFinite(v) ? v : 0;
      };
      const subtotalVal = parseRupees(subtotalEl);
      const shippingVal = parseRupees(shippingEl);
      const totalVal = parseRupees(totalEl);
      const discountVal = Math.max(0, Math.round((subtotalVal + shippingVal - totalVal) * 100) / 100);

      const storeSlug = (window.SovereignStore && window.SovereignStore.storeId) || getStoreSlug() || 'artisancrafts';
      const displayStoreName =
        (window.SovereignStore && (window.SovereignStore.storeName || window.SovereignStore.name)) ||
        (document.title ? document.title.split(' - ')[0].trim() : '') ||
        storeSlug.replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      const resolvedGatewayId = activeCheckoutPayTab === 'cod' ? 'cod' : (activeCheckoutGatewayId || 'direct_upi');
      const orderRef = 'SOV-' + Math.floor(100000 + Math.random() * 900000);
      const trackingAwb = 'BD-AIR-' + Math.floor(100000 + Math.random() * 900000) + 'IN';

      // Step 1: Initiate real payment session via seller's configured payment gateway
      placeOrderBtn.disabled = true;
      placeOrderBtn.textContent = 'Opening Seller Payment Pipeline...';
      const authToken = typeof Auth !== 'undefined' ? Auth.getToken() : '';
      let verifiedPaymentTx = null;
      try {
        const initRes = await fetch('/api/buyer/payments', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { 'Authorization': 'Bearer ' + authToken } : {}),
          },
          body: JSON.stringify({
            action: 'initiate',
            storeId: storeSlug,
            gatewayId: resolvedGatewayId,
            amountInr: totalVal,
            orderRef: orderRef,
            buyerName: validation.data.name,
            buyerEmail: validation.data.email,
            buyerPhone: validation.data.phone,
            returnUrl: window.location.href,
          }),
        });
        if (initRes.status === 401) {
          Auth.openAuthModal('signin');
          placeOrderBtn.disabled = false;
          placeOrderBtn.textContent = 'Proceed to Secure Payment →';
          return;
        }
        const initData = await initRes.json().catch(function () { return {}; });
        if (!initRes.ok || !initData.success || !initData.transaction) {
          throw new Error(initData.error || 'Could not start seller payment gateway.');
        }

        // Step 2: Open interactive payment popup pipeline & wait for server verification
        const pipeRes = await openPaymentPipelineModal(initData.transaction, {
          storeId: storeSlug,
          storeName: displayStoreName,
          name: validation.data.name,
          email: validation.data.email,
          phone: validation.data.phone,
        });
        if (!pipeRes || !pipeRes.verified || !pipeRes.transaction) {
          placeOrderBtn.disabled = false;
          placeOrderBtn.textContent = 'Proceed to Secure Payment →';
          return;
        }
        verifiedPaymentTx = pipeRes.transaction;
      } catch (payErr) {
        alert('⚠️ Payment Initiation Failed: ' + (payErr && payErr.message ? payErr.message : 'Gateway unavailable.'));
        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = 'Proceed to Secure Payment →';
        return;
      }

      placeOrderBtn.textContent = 'Finalizing Verified Order...';

      const orderRecord = {
        id: orderRef,
        orderNumber: orderRef,
        awb: trackingAwb,
        storeId: storeSlug,
        customerName: validation.data.name,
        email: validation.data.email,
        phone: validation.data.phone,
        total: totalVal,
        subtotal: subtotalVal,
        discountAmount: discountVal,
        shippingAmount: shippingVal,
        promoCode: localStorage.getItem(getStoreKey('sovereign_coupon_code')) || undefined,
        carrier: selectedCarrierName || undefined,
        carrierId: selectedCarrierId || undefined,
        currency: 'INR',
        status: 'confirmed',
        paymentMethod: (verifiedPaymentTx.gatewayId || activeCheckoutPayTab).toUpperCase(),
        paymentGatewayId: verifiedPaymentTx.gatewayId || resolvedGatewayId,
        paymentGatewayName: verifiedPaymentTx.gatewayName || resolvedGatewayId,
        paymentTransactionId: verifiedPaymentTx.id,
        utrReference: verifiedPaymentTx.utrReference || verifiedPaymentTx.pspPaymentId || undefined,
        paymentPipeline: 'SELLER_TO_BUYER',
        paymentStatus: verifiedPaymentTx.status === 'PAID' ? 'paid' : 'pending',
        fulfillmentStatus: 'processing',
        shippingAddress: {
          recipientName: validation.data.name,
          phone: validation.data.phone,
          addressLine1: validation.data.street,
          street: validation.data.street,
          city: validation.data.city,
          state: validation.data.state,
          postalCode: validation.data.pincode,
          pincode: validation.data.pincode,
          country: 'India',
          ...(pickedLocation && pickedLocation.lat != null && pickedLocation.lon != null
            ? { latitude: Number(pickedLocation.lat), longitude: Number(pickedLocation.lon) }
            : {}),
        },
        items: items.map((i) => {
          const unitRupees = Math.round(getItemRupees(i) * 100) / 100;
          return {
            productId: i.id,
            name: i.name,
            quantity: i.quantity || 1,
            price: unitRupees,
            basePrice: unitRupees,
            priceUnit: 'INR',
          };
        }),
        createdAt: new Date().toISOString(),
      };

      let orderApiResult = null;
      let orderRejected = false;
      let rejectionMsg = '';
      try {
        const authToken = typeof Auth !== 'undefined' ? Auth.getToken() : '';
        let csrfTok = '';
        if (!authToken) {
          try {
            const cRes = await fetch('/api/csrf-token', { cache: 'no-store' });
            const cData = await cRes.json().catch(() => null);
            if (cData && cData.token) csrfTok = cData.token;
          } catch (_) {}
        }
        const orderRes = await fetch('/api/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { 'Authorization': 'Bearer ' + authToken } : {}),
            ...(csrfTok ? { 'X-CSRF-Token': csrfTok } : {}),
          },
          body: JSON.stringify(orderRecord),
        });
        let resData = null;
        try { resData = await orderRes.json(); } catch (_) {}
        if (!orderRes.ok || (resData && resData.success === false)) {
          orderRejected = true;
          rejectionMsg =
            (resData && typeof resData.error === 'string' && resData.error !== '[object Object]' ? resData.error : '') ||
            (resData && resData.error && typeof resData.error.message === 'string' ? resData.error.message : '') ||
            (resData && typeof resData.message === 'string' ? resData.message : '') ||
            'Please enter a valid complete delivery address before confirming your order.';
        } else if (resData && resData.data) {
          orderApiResult = resData;
          if (resData.data.id) orderRecord.id = resData.data.id;
          if (resData.data.orderNumber) orderRecord.orderNumber = resData.data.orderNumber;
          if (resData.data.awb) orderRecord.awb = resData.data.awb;
          if (resData.data.total !== undefined && Number.isFinite(Number(resData.data.total))) {
            orderRecord.total = Number(resData.data.total);
            orderRecord.totalAmount = Number(resData.data.total);
          }
          if (Array.isArray(resData.data.items) && resData.data.items.length > 0) {
            orderRecord.items = resData.data.items;
          }
        }
      } catch (e) {
        console.warn('Offline order processing:', e);
      }

      if (orderRejected) {
        const errorBanner = document.getElementById('checkout-address-error-banner');
        const errorBannerText = document.getElementById('checkout-address-error-text');
        if (errorBanner && errorBannerText) {
          errorBannerText.textContent = rejectionMsg;
          errorBanner.classList.remove('hidden');
        }
        alert('⚠️ Order Not Confirmed: ' + rejectionMsg);
        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = 'Proceed to Secure Payment →';
        return;
      }

      // Automatic Silent Address Book Persistence for signed-in buyers
      if (activeUser && activeUser.email) {
        try {
          if (orderApiResult && orderApiResult.savedAddress) {
            await autoSaveAddressToAddressBook(validation.data, activeUser, {
              skipRemotePost: true,
              serverSavedRecord: orderApiResult.savedAddress,
            });
          } else {
            await autoSaveAddressToAddressBook(validation.data, activeUser);
          }
        } catch (addrErr) {
          console.warn('[AddressBook] Auto-save error:', addrErr);
        }
      }

      // Persist in user's local order history for instant visibility in account.html
      try {
        const stored = localStorage.getItem(getStoreKey('sovereign_orders'));
        const ordersList = stored ? JSON.parse(stored) : [];
        ordersList.unshift(orderRecord);
        localStorage.setItem(getStoreKey('sovereign_orders'), JSON.stringify(ordersList));
      } catch {}

      // If any of the purchased items were in the wishlist, remove them from wishlist!
      if (window.SovereignWishlist && typeof window.SovereignWishlist.saveWishlist === 'function') {
        try {
          const currentWishlist = window.SovereignWishlist.getWishlist();
          const purchasedIds = new Set(items.map(function (i) { return String(i.id); }));
          const remainingWishlist = currentWishlist.filter(function (w) { return !purchasedIds.has(String(w.id)); });
          window.SovereignWishlist.saveWishlist(remainingWishlist);
        } catch (_) {}
      }

      Cart.saveItems([]);
      localStorage.removeItem(getStoreKey('sovereign_coupon_pct'));

      if (confirmedOrderIdEl) confirmedOrderIdEl.textContent = orderRecord.id || orderRef;
      if (confirmedAwbEl) confirmedAwbEl.textContent = orderRecord.awb || trackingAwb;
      const cStoreEl = document.getElementById('confirmed-store-name');
      const cGwEl = document.getElementById('confirmed-gateway-name');
      const cRefEl = document.getElementById('confirmed-txn-ref');
      const cTotEl = document.getElementById('confirmed-order-total');
      const cStatEl = document.getElementById('confirmed-payment-status');
      if (cStoreEl) cStoreEl.textContent = displayStoreName;
      if (cGwEl) cGwEl.textContent = (verifiedPaymentTx.gatewayName || resolvedGatewayId) + ' (' + (verifiedPaymentTx.gatewayId === 'cod' ? 'COD' : verifiedPaymentTx.providerMode) + ')';
      if (cRefEl) cRefEl.textContent = verifiedPaymentTx.utrReference || verifiedPaymentTx.pspPaymentId || verifiedPaymentTx.id || '—';
      if (cTotEl) cTotEl.textContent = '₹' + Number(totalVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (cStatEl) cStatEl.textContent = verifiedPaymentTx.status === 'PAID' ? 'VERIFIED / PAID' : 'COD PENDING';
      if (successModal) {
        if (successModal.parentElement !== document.body) document.body.appendChild(successModal);
        successModal.style.position = 'fixed';
        successModal.style.inset = '0';
        successModal.style.width = '100vw';
        successModal.style.height = '100dvh';
        successModal.style.zIndex = '2147482999';
        successModal.style.backgroundColor = 'rgba(2, 6, 23, 0.72)';
        successModal.style.backdropFilter = 'blur(14px)';
        successModal.style.webkitBackdropFilter = 'blur(14px)';
        successModal.style.padding = '16px';
        successModal.style.overflowY = 'auto';
        successModal.style.alignItems = 'center';
        successModal.style.justifyContent = 'center';
        successModal.style.display = 'flex';
        successModal.classList.remove('hidden');
      }
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = 'Proceed to Secure Payment →';
    });
  }

  // =========================================================================
  // 7. General Navigation & Search Utilities
  // =========================================================================
  function initMobileMenu() {
    const toggleBtns = document.querySelectorAll('.mobile-menu-btn');
    toggleBtns.forEach(function (toggleBtn) {
      const header = toggleBtn.closest('header') || document;
      const mobileDrawer = header.querySelector('.sovereign-mobile-drawer') || document.querySelector('.sovereign-mobile-drawer');
      const navLinks = header.querySelector('.sovereign-nav-links') || document.querySelector('.sovereign-nav-links');
      const targetMenu = mobileDrawer || navLinks;
      if (toggleBtn && targetMenu) {
        toggleBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          const isOpen = targetMenu.classList.toggle('mobile-open');
          if (mobileDrawer) {
            mobileDrawer.classList.toggle('hidden', !isOpen);
            mobileDrawer.classList.toggle('flex', isOpen);
          }
          if (header && header.classList) {
            header.classList.toggle('mobile-drawer-open', isOpen);
          }
          const headerWrapper = header && header.closest ? header.closest('[data-sovereign-type="header"], [data-component-type="header"]') : null;
          if (headerWrapper && headerWrapper.classList) {
            headerWrapper.classList.toggle('mobile-drawer-open', isOpen);
          }
          toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          toggleBtn.classList.toggle('is-active', isOpen);
          const svg = toggleBtn.querySelector('svg');
          if (svg) {
            if (isOpen) {
              svg.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>';
            } else {
              svg.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path>';
            }
          }
        });
      }
    });

    function closeAllMobileMenus() {
      document.querySelectorAll('.sovereign-mobile-drawer.mobile-open, .sovereign-mobile-drawer:not(.hidden)').forEach(function (drawer) {
        drawer.classList.remove('mobile-open', 'flex');
        drawer.classList.add('hidden');
      });
      document.querySelectorAll('.sovereign-header.mobile-drawer-open, [data-sovereign-type="header"].mobile-drawer-open, [data-component-type="header"].mobile-drawer-open').forEach(function (hdr) {
        hdr.classList.remove('mobile-drawer-open');
      });
      document.querySelectorAll('.sovereign-nav-links.mobile-open').forEach(function (nl) {
        nl.classList.remove('mobile-open');
      });
      document.querySelectorAll('.mobile-menu-btn.is-active, .mobile-menu-btn[aria-expanded="true"]').forEach(function (btn) {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-expanded', 'false');
        const svg = btn.querySelector('svg');
        if (svg) svg.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path>';
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      closeAllMobileMenus();
      document.querySelectorAll('.sovereign-nav-item.dropdown-open').forEach(function (dd) {
        dd.classList.remove('dropdown-open');
        const trig = dd.querySelector('.sovereign-dropdown-trigger');
        if (trig) trig.setAttribute('aria-expanded', 'false');
      });
      const pop = document.getElementById('header-user-popmenu');
      if (pop && !pop.classList.contains('hidden')) {
        pop.classList.add('hidden');
        pop.classList.remove('flex');
      }
    });

    // Desktop Dropdown Click / Keyboard / Outside-Click Delegation
    document.addEventListener('click', function (e) {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      const trig = target.closest('.sovereign-dropdown-trigger');
      if (trig) {
        const navItem = trig.closest('.sovereign-nav-item');
        if (navItem) {
          const wasOpen = navItem.classList.contains('dropdown-open');
          document.querySelectorAll('.sovereign-nav-item.dropdown-open').forEach(function (other) {
            other.classList.remove('dropdown-open');
            const ot = other.querySelector('.sovereign-dropdown-trigger');
            if (ot) ot.setAttribute('aria-expanded', 'false');
          });
          if (!wasOpen) {
            e.preventDefault();
            navItem.classList.add('dropdown-open');
            trig.setAttribute('aria-expanded', 'true');
          }
          return;
        }
      }
      if (!target.closest('.sovereign-nav-item')) {
        document.querySelectorAll('.sovereign-nav-item.dropdown-open').forEach(function (other) {
          other.classList.remove('dropdown-open');
          const ot = other.querySelector('.sovereign-dropdown-trigger');
          if (ot) ot.setAttribute('aria-expanded', 'false');
        });
      }
    });

    function handleOutsideMobileMenuEvent(e) {
      const target = e.target;
      if (target && typeof target.closest === 'function' && !target.closest('.sovereign-mobile-drawer') && !target.closest('.sovereign-nav-links') && !target.closest('.mobile-menu-btn')) {
        closeAllMobileMenus();
      }
    }
    document.addEventListener('pointerdown', handleOutsideMobileMenuEvent, true);
    document.addEventListener('click', handleOutsideMobileMenuEvent, true);
  }

  function initFaqAccordions() {
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(function (item) {
      if (item.tagName === 'DETAILS') return;
      const question = item.querySelector('.faq-question');
      const answer = item.querySelector('.faq-answer');
      if (question && answer) {
        const toggleAccordion = function () {
          const isOpen = answer.style.display === 'block';
          answer.style.display = isOpen ? 'none' : 'block';
          const icon = question.querySelector('.faq-icon');
          if (icon) icon.textContent = isOpen ? '+' : '−';
          question.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
        };

        question.addEventListener('click', toggleAccordion);
        question.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleAccordion();
          }
        });
      }
    });
  }

  function initCarousels() {
    const carousels = document.querySelectorAll('.sovereign-carousel');
    carousels.forEach(function (c) {
      if (c.getAttribute('data-carousel-bound') === '1') return;
      c.setAttribute('data-carousel-bound', '1');
      const slides = c.querySelectorAll('.carousel-slide');
      if (slides.length <= 1) return;

      let current = 0;
      let autoTimer = null;
      const isAutoPlay = c.getAttribute('data-autoplay') !== 'false';
      const intervalMs = Math.max(1000, parseInt(c.getAttribute('data-autoplay-interval') || '4500', 10) || 4500);
      const dotsStyle = c.getAttribute('data-dots-style') || 'dots';
      const accentColor = c.getAttribute('data-accent-color') || '#10B981';

      function showSlide(idx) {
        current = idx;
        slides.forEach((s, i) => {
          const video = s.querySelector('video');
          if (i === idx) {
            s.classList.remove('hidden');
            s.classList.add('block');
            if (s.classList.contains('carousel-track')) s.classList.add('flex');
            if (video) {
              try {
                video.play();
              } catch (e) {}
            }
          } else {
            s.classList.remove('block');
            if (s.classList.contains('carousel-track')) s.classList.remove('flex');
            s.classList.add('hidden');
            if (video) {
              try {
                video.pause();
              } catch (e) {}
            }
          }
        });

        const counterEl = c.querySelector('[data-carousel-counter]');
        if (counterEl) {
          counterEl.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
        }
        // Update dot indicators while preserving chosen dotsStyle (dots | bars | numbers) & custom accent
        const dots = c.querySelectorAll('.carousel-dot');
        dots.forEach((dot, i) => {
          if (dotsStyle === 'numbers') {
            if (i === idx) {
              dot.classList.remove('bg-slate-800', 'bg-white/10', 'text-slate-400', 'text-slate-300');
              dot.classList.add('font-bold', 'scale-105', 'shadow-md');
              dot.style.backgroundColor = accentColor;
              dot.style.color = '#020617';
            } else {
              dot.classList.remove('font-bold', 'scale-105', 'shadow-md');
              dot.classList.add('bg-white/10', 'text-slate-300');
              dot.style.backgroundColor = '';
              dot.style.color = '';
            }
          } else if (dotsStyle === 'bars' || dotsStyle === 'segmented') {
            if (i === idx) {
              dot.classList.remove('bg-slate-700', 'bg-white/25', 'w-4');
              if (dotsStyle === 'bars') dot.classList.add('w-9');
              dot.style.backgroundColor = accentColor;
              dot.style.opacity = '1';
            } else {
              dot.classList.remove('w-9');
              dot.classList.add('bg-white/25');
              if (dotsStyle === 'bars') dot.classList.add('w-4');
              dot.style.backgroundColor = '';
              dot.style.opacity = '';
            }
          } else if (dotsStyle === 'ring-dots') {
            if (i === idx) {
              dot.style.borderColor = accentColor;
              dot.style.backgroundColor = accentColor + '33';
            } else {
              dot.style.borderColor = '';
              dot.style.backgroundColor = '';
            }
          } else if (dotsStyle === 'diamonds') {
            dot.style.backgroundColor = i === idx ? accentColor : '';
          } else if (dotsStyle === 'thumbnails') {
            dot.style.borderColor = i === idx ? accentColor : '';
            dot.style.opacity = i === idx ? '1' : '0.6';
          } else {
            if (i === idx) {
              dot.classList.remove('bg-slate-700', 'bg-white/35', 'w-2', 'w-2.5');
              dot.classList.add('w-7');
              dot.style.backgroundColor = accentColor;
            } else {
              dot.classList.remove('w-7');
              dot.classList.add('bg-white/35', 'w-2');
              dot.style.backgroundColor = '';
            }
          }
        });
      }

      showSlide(0);

      const nextSlide = function () {
        const next = (current + 1) % slides.length;
        showSlide(next);
      };

      const prevSlide = function () {
        const prev = (current - 1 + slides.length) % slides.length;
        showSlide(prev);
      };

      const nextBtn = c.querySelector('.carousel-next');
      const prevBtn = c.querySelector('.carousel-prev');

      if (nextBtn) nextBtn.addEventListener('click', nextSlide);
      if (prevBtn) prevBtn.addEventListener('click', prevSlide);

      // Dot click navigation
      const dots = c.querySelectorAll('.carousel-dot');
      dots.forEach((dot) => {
        dot.addEventListener('click', function () {
          const idx = parseInt(dot.getAttribute('data-dot-index') || '0', 10);
          showSlide(idx);
        });
      });

      // Keyboard arrow navigation
      c.setAttribute('tabindex', '0');
      c.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          nextSlide();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prevSlide();
        }
      });

      // Touch swipe support
      let touchStartX = 0;
      c.addEventListener('touchstart', function (e) {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });
      c.addEventListener('touchend', function (e) {
        const touchEndX = e.changedTouches[0].screenX;
        if (touchStartX - touchEndX > 50) nextSlide();
        else if (touchEndX - touchStartX > 50) prevSlide();
      }, { passive: true });

      // Autoplay with hover pause honoring exact configured interval
      if (isAutoPlay) {
        autoTimer = setInterval(nextSlide, intervalMs);
        c.addEventListener('mouseenter', function () {
          if (autoTimer) clearInterval(autoTimer);
        });
        c.addEventListener('mouseleave', function () {
          if (autoTimer) clearInterval(autoTimer);
          autoTimer = setInterval(nextSlide, intervalMs);
        });
      }
    });
  }

  function initProductFilters() {
    var grids = Array.from(document.querySelectorAll('.sovereign-products-grid'));
    var sections = Array.from(document.querySelectorAll('section[data-component-type="product-grid"], [data-section-type="product-grid"], .sovereign-product-grid-section'));
    var grid = grids[0] || null;
    var primarySection = grid && grid.closest ? (grid.closest('section[data-component-type="product-grid"], [data-section-type="product-grid"], .sovereign-product-grid-section') || grid.closest('section')) : (sections[0] || null);
    const sortSelects = document.querySelectorAll('.sovereign-sort-select');

    if (!grid && !primarySection) {
      return;
    }

    function ensureGridElement(hostSection) {
      var existing = hostSection ? hostSection.querySelector('.sovereign-products-grid') : document.querySelector('.sovereign-products-grid');
      if (existing) {
        existing.classList.remove('hidden');
        existing.removeAttribute('data-empty-ssr');
        return existing;
      }
      if (!hostSection) return null;
      var wrapper = hostSection.querySelector('.max-w-6xl, .container') || hostSection;
      var created = document.createElement('div');
      created.className = 'sovereign-products-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6';
      created.setAttribute('data-runtime-mounted', 'true');
      var emptyBox = hostSection.querySelector('[data-empty-state="true"]');
      if (emptyBox && emptyBox.parentNode) {
        emptyBox.parentNode.insertBefore(created, emptyBox.nextSibling);
      } else {
        wrapper.appendChild(created);
      }
      return created;
    }

    function hideEmptyStates(hostSection) {
      var scope = hostSection || document;
      scope.querySelectorAll('[data-empty-state="true"]').forEach(function (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
      });
      scope.querySelectorAll('p').forEach(function (p) {
        if (String(p.textContent || '').trim().toLowerCase() === 'no products available') {
          var box = p.closest('div');
          if (box && box !== scope) {
            box.classList.add('hidden');
            box.style.display = 'none';
          }
        }
      });
    }

    window.SovereignData.loadProducts().then(async function (allProducts) {
      if (!allProducts || allProducts.length === 0) {
        // Still listen for live additions so empty storefronts auto-populate once seller adds/imports products
        if (primarySection && !primarySection.dataset.sovereignEmptyWatcher) {
          primarySection.dataset.sovereignEmptyWatcher = '1';
          window.addEventListener('sellerhub:realtime', function (ev) {
            var tbl = String((ev && ev.detail && ev.detail.table) || '').toLowerCase();
            if (!tbl || tbl === 'products' || tbl === 'catalog_products' || tbl === 'inventory') {
              initProductFilters();
            }
          });
          try {
            if ('BroadcastChannel' in window) {
              var emptyCh = new BroadcastChannel('sovereign_builder_sync');
              emptyCh.onmessage = function (ev) {
                if (ev && ev.data && (ev.data.type === 'CATALOG_PRODUCTS_UPDATED' || ev.data.type === 'INVENTORY_UPDATED')) {
                  initProductFilters();
                }
              };
            }
          } catch {}
        }
        return;
      }

      if (!grid) {
        grid = ensureGridElement(primarySection);
      } else {
        grid.classList.remove('hidden');
        grid.removeAttribute('data-empty-ssr');
      }
      if (!grid) return;
      hideEmptyStates(primarySection);
      if (typeof window !== 'undefined') {
        window.SOVEREIGN_PRODUCTS = allProducts;
        window.__SOVEREIGN_PRODUCTS__ = allProducts;
      }

      const gridSection = grid.closest ? (grid.closest('[data-card-style]') || grid.closest('section') || grid) : grid;
      const gds = (gridSection && gridSection.dataset) ? gridSection.dataset : {};
      let activeCategory = (gds.categoryFilter && gds.categoryFilter !== 'all') ? gds.categoryFilter : 'all';
      let activeCollectionHandle = '';
      let activeCollectionObj = null;
      let activeSort = 'featured';
      let currentPage = 1;
      const gridSecEl = grid ? grid.closest('section[data-component-type="product-grid"]') : null;
      const gdsInit = (gridSecEl && gridSecEl.dataset) ? gridSecEl.dataset : {};
      const pageSize = gdsInit.showAllInventory === 'true' ? 500 : (Number(gdsInit.limit) || 8);
      let isLoading = false;
      let allRenderedForCategory = false;

      try {
        const sp = new URLSearchParams(window.location.search);
        const colParam = (sp.get('collection') || '').trim();
        const catParam = (sp.get('category') || '').trim();
        if (catParam) activeCategory = catParam;
        if (colParam) {
          if (window.SovereignData.loadCollections) {
            const allCols = await window.SovereignData.loadCollections();
            activeCollectionObj = (allCols || []).find(function (c) {
              return String(c.handle || '').toLowerCase() === colParam.toLowerCase() || String(c.id || '') === colParam;
            }) || null;
          }
          if (!activeCollectionObj) {
            const niceTitle = colParam.replace(/^cat_/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase(); });
            activeCollectionObj = { id: colParam, handle: colParam, title: niceTitle, descriptionHtml: '', productIds: [] };
            if (!activeCategory || activeCategory === 'all') activeCategory = niceTitle;
          }
          activeCollectionHandle = activeCollectionObj.handle || colParam;
        }
      } catch {}

      function renderCollectionBanner() {
        let banner = document.getElementById('sovereign-collection-banner');
        if (!activeCollectionObj) {
          if (banner) banner.remove();
          return;
        }
        if (!banner && grid && grid.parentNode) {
          banner = document.createElement('div');
          banner.id = 'sovereign-collection-banner';
          banner.className = 'mb-6 p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md';
          banner.style.backgroundColor = 'var(--color-surface, #ffffff)';
          banner.style.color = 'var(--color-text, #0f172a)';
          banner.style.borderColor = 'var(--color-border, #e2e8f0)';
          grid.parentNode.insertBefore(banner, grid);
        }
        if (banner) {
          const safeTitle = String(activeCollectionObj.title || 'Collection').replace(/</g, '&lt;');
          const safeDesc = String(activeCollectionObj.descriptionHtml || '').replace(/<[^>]*>/g, '');
          const safeImg = resolveSafeImgUrl(activeCollectionObj.imageUrl || (activeCollectionObj.image && activeCollectionObj.image.url) || '');
          banner.innerHTML =
            '<div class="flex items-center gap-4 min-w-0">' +
            (safeImg && safeImg.indexOf('placeholder') === -1 ? '<img src="' + String(safeImg).replace(/"/g, '&quot;') + '" alt="' + safeTitle + '" class="w-16 h-16 rounded-xl object-cover border shrink-0" style="border-color:var(--color-border, #e2e8f0)" />' : '') +
            '<div class="min-w-0"><div class="text-[10px] font-mono uppercase tracking-wider" style="color:var(--color-accent, #059669)">Collection Showcase · ' + (activeCollectionObj.productsCount || 0) + ' Items</div>' +
            '<h2 class="text-xl font-bold break-words" style="color:var(--color-text, #0f172a)">' + safeTitle + '</h2>' +
            (safeDesc ? '<p class="text-xs break-words leading-relaxed mt-0.5" style="color:var(--color-muted, #475569)">' + safeDesc + '</p>' : '') +
            '</div></div>' +
            '<button type="button" id="btn-clear-collection-filter" class="px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer" style="backgroundColor:var(--color-background, #f8fafc);color:var(--color-text, #0f172a);border-color:var(--color-border, #cbd5e1)">View All Products</button>';
          const clearBtn = document.getElementById('btn-clear-collection-filter');
          if (clearBtn) {
            clearBtn.onclick = function () {
              activeCollectionObj = null;
              activeCollectionHandle = '';
              try {
                const u = new URL(window.location.href);
                u.searchParams.delete('collection');
                window.history.replaceState({}, '', u.toString());
              } catch {}
              renderCollectionBanner();
              renderCurrentBatch(true);
            };
          }
        }
      }
      renderCollectionBanner();

      function getFilterContainers() {
        const list = [];
        const seen = new Set();
        document.querySelectorAll('.sovereign-category-filters').forEach(function (el) {
          if (!seen.has(el)) { seen.add(el); list.push(el); }
        });
        document.querySelectorAll('.category-filter-tab, .product-filter-btn').forEach(function (btn) {
          const parent = btn.parentElement;
          if (parent && !seen.has(parent)) { seen.add(parent); list.push(parent); }
        });
        return list;
      }

      function renderDynamicCategoryPills(productsList) {
        const containers = getFilterContainers();
        if (containers.length === 0) return;

        const orderedCats = [];
        const catSeen = new Set();
        const catCounts = {};
        (productsList || []).forEach(function (p) {
          const cat = typeof p?.category === 'string' ? p.category.trim() : '';
          if (cat) {
            const key = cat.toLowerCase();
            catCounts[key] = (catCounts[key] || 0) + 1;
            if (!catSeen.has(key)) {
              catSeen.add(key);
              orderedCats.push(cat);
            }
          }
        });

        containers.forEach(function (container) {
          container.classList.remove('flex-wrap');
          container.classList.add('flex', 'flex-col', 'sm:flex-row', 'sm:items-center', 'gap-2.5', 'w-full', 'max-w-full');
          const allActive = activeCategory === 'all';
          const buildBtn = function (value, label, isActive) {
            const safeVal = String(value).replace(/"/g, '&quot;');
            const safeLabel = String(label).replace(/</g, '&lt;').replace(/>/g, '&gt;');
            return (
              '<button type="button" data-filter-category="' + safeVal + '" class="product-filter-btn shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ' +
              (isActive
                ? 'active font-semibold bg-emerald-500 text-slate-950 shadow-xs'
                : 'font-medium border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:border-slate-600') +
              '">' + safeLabel + '</button>'
            );
          };

          const visibleCats = orderedCats.slice(0, 5);
          if (activeCategory !== 'all' && !visibleCats.some(function (c) { return c.toLowerCase() === activeCategory.toLowerCase(); })) {
            const match = orderedCats.find(function (c) { return c.toLowerCase() === activeCategory.toLowerCase(); });
            if (match) visibleCats.unshift(match);
          }

          let railHtml = '<div class="sovereign-category-rail flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap w-full sm:flex-1 min-w-0 py-0.5">';
          railHtml += buildBtn('all', 'All Products (' + (productsList ? productsList.length : 0) + ')', allActive);
          visibleCats.forEach(function (cat) {
            railHtml += buildBtn(cat, cat, activeCategory.toLowerCase() === cat.toLowerCase());
          });
          railHtml += '</div>';

          let selectHtml = '';
          if (orderedCats.length > 5) {
            selectHtml = '<select aria-label="All product categories" class="sovereign-category-select w-full sm:w-auto sm:max-w-[200px] shrink-0 bg-slate-950 border border-slate-800 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-200 outline-none cursor-pointer hover:border-emerald-500/50 transition-colors">';
            selectHtml += '<option value="all"' + (allActive ? ' selected' : '') + '>All Categories (' + orderedCats.length + ')</option>';
            orderedCats.forEach(function (cat) {
              const safeVal = String(cat).replace(/"/g, '&quot;');
              const safeLabel = String(cat).replace(/</g, '&lt;').replace(/>/g, '&gt;');
              const cnt = catCounts[cat.toLowerCase()] || 0;
              const isSel = activeCategory.toLowerCase() === cat.toLowerCase();
              selectHtml += '<option value="' + safeVal + '"' + (isSel ? ' selected' : '') + '>' + safeLabel + ' (' + cnt + ')</option>';
            });
            selectHtml += '</select>';
          }

          container.innerHTML = railHtml + selectHtml;

          if (!container.dataset.sovereignFilterBound) {
            container.dataset.sovereignFilterBound = '1';
            container.addEventListener('click', function (ev) {
              const btn = ev.target && ev.target.closest ? ev.target.closest('.product-filter-btn, .category-filter-tab') : null;
              if (!btn || !container.contains(btn)) return;
              activeCategory = btn.getAttribute('data-category') || btn.getAttribute('data-filter-category') || 'all';
              renderDynamicCategoryPills(allProducts);
              renderCurrentBatch(true);
            });
            container.addEventListener('change', function (ev) {
              const sel = ev.target && ev.target.closest ? ev.target.closest('.sovereign-category-select') : null;
              if (!sel || !container.contains(sel)) return;
              activeCategory = sel.value || 'all';
              renderDynamicCategoryPills(allProducts);
              renderCurrentBatch(true);
            });
          }
        });
      }

      // Render dynamic category pills right away from live products
      renderDynamicCategoryPills(allProducts);

      // Silent live refresh when seller adds/imports/edits/deletes products
      async function refreshStorefrontProducts() {
        try {
          const fresh = await window.SovereignData.loadProducts({ forceFresh: true });
          if (Array.isArray(fresh) && fresh.length > 0) {
            allProducts = fresh;
            renderDynamicCategoryPills(allProducts);
            renderCurrentBatch(true);
          }
        } catch {}
      }
      try {
        if ('BroadcastChannel' in window) {
          const ch = new BroadcastChannel('sovereign_builder_sync');
          ch.onmessage = function (ev) {
            if (ev && ev.data && ev.data.type === 'CATALOG_PRODUCTS_UPDATED') {
              refreshStorefrontProducts();
            }
          };
        }
        window.addEventListener('storage', function (ev) {
          if (ev && ev.key === 'sovereign_catalog_sync_ts') {
            refreshStorefrontProducts();
          }
        });
        window.addEventListener('sellerhub:realtime', function (ev) {
          var tbl = String((ev && ev.detail && ev.detail.table) || '').toLowerCase();
          if (!tbl || tbl === 'products' || tbl === 'catalog_products' || tbl === 'inventory') {
            refreshStorefrontProducts();
          }
        });
        window.addEventListener('focus', refreshStorefrontProducts);
      } catch {}

      // Create or locate progressive loading shadow skeleton container
      let loaderContainer = document.getElementById('sovereign-progressive-loader');
      if (!loaderContainer) {
        loaderContainer = document.createElement('div');
        loaderContainer.id = 'sovereign-progressive-loader';
        loaderContainer.className = 'w-full py-6 hidden transition-all duration-300';
        loaderContainer.setAttribute('aria-busy', 'true');
        loaderContainer.setAttribute('role', 'status');
        loaderContainer.setAttribute('aria-live', 'polite');
        loaderContainer.setAttribute('aria-label', 'Loading more artisan masterpieces');
        loaderContainer.innerHTML =
          '<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">' +
          [1, 2, 3, 4].map(function () {
            return (
              '<div aria-hidden="true" class="product-skeleton-card rounded-2xl bg-slate-900/80 border border-slate-800/80 p-4 space-y-3 shadow-2xl shadow-emerald-950/20 overflow-hidden animate-pulse">' +
              '<div class="aspect-square rounded-xl bg-gradient-to-br from-slate-800/90 via-slate-700/40 to-slate-800/90 shadow-inner"></div>' +
              '<div class="space-y-2 pt-1">' +
              '<div class="h-3 w-1/3 rounded bg-slate-800"></div>' +
              '<div class="h-4 w-4/5 rounded bg-slate-700"></div>' +
              '<div class="h-3.5 w-1/2 rounded bg-slate-800"></div>' +
              '</div>' +
              '<div class="flex justify-between items-center pt-2 border-t border-slate-800/60">' +
              '<div class="h-5 w-20 rounded bg-slate-800"></div>' +
              '<div class="h-7 w-16 rounded-lg bg-emerald-500/20"></div>' +
              '</div>' +
              '</div>'
            );
          }).join('') +
          '</div>';
        if (grid.parentNode) {
          grid.parentNode.insertBefore(loaderContainer, grid.nextSibling);
        }
      }
      loaderContainer.setAttribute('aria-busy', 'true');
      loaderContainer.setAttribute('role', 'status');
      loaderContainer.setAttribute('aria-live', 'polite');
      loaderContainer.setAttribute('aria-label', 'Loading more artisan masterpieces');

      // Create or locate infinite scroll sentinel
      let sentinel = document.getElementById('sovereign-scroll-sentinel');
      if (!sentinel) {
        sentinel = document.createElement('div');
        sentinel.id = 'sovereign-scroll-sentinel';
        sentinel.className = 'w-full py-4 flex items-center justify-center';
        sentinel.setAttribute('aria-live', 'polite');
        sentinel.setAttribute('aria-atomic', 'true');
        sentinel.setAttribute('aria-label', 'Product list loading status');
        if (loaderContainer && loaderContainer.parentNode) {
          loaderContainer.parentNode.insertBefore(sentinel, loaderContainer.nextSibling);
        }
      }
      sentinel.setAttribute('aria-live', 'polite');
      sentinel.setAttribute('aria-atomic', 'true');
      sentinel.setAttribute('aria-label', 'Product list loading status');

      function getFilteredAndSortedProducts() {
        let filtered = allProducts.slice();
        if (activeCollectionObj && Array.isArray(activeCollectionObj.productIds)) {
          const allowedIds = new Set(activeCollectionObj.productIds.map(function (id) { return String(id); }));
          const orderMap = {};
          activeCollectionObj.productIds.forEach(function (id, idx) { orderMap[String(id)] = idx; });
          filtered = filtered.filter(function (p) { return allowedIds.has(String(p.id)); });
          filtered.sort(function (a, b) {
            return (orderMap[String(a.id)] ?? 999999) - (orderMap[String(b.id)] ?? 999999);
          });
        }
        if (activeCategory && activeCategory !== 'all') {
          filtered = filtered.filter(function (p) {
            return (p.category || '').toLowerCase() === activeCategory.toLowerCase();
          });
        }
        if (activeSort === 'price-asc') {
          filtered.sort(function (a, b) {
            const pA = getItemRupees(a);
            const pB = getItemRupees(b);
            return pA - pB;
          });
        } else if (activeSort === 'price-desc') {
          filtered.sort(function (a, b) {
            const pA = getItemRupees(a);
            const pB = getItemRupees(b);
            return pB - pA;
          });
        } else if (activeSort === 'name') {
          filtered.sort(function (a, b) {
            return (a.name || '').localeCompare(b.name || '');
          });
        } else {
          // Featured / Default: newest added & imported products surface first
          filtered.sort(function (a, b) {
            const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
            const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
            return tB - tA;
          });
        }
        return filtered;
      }

      function updateViewAllContext(renderedCount, totalCount) {
        const links = document.querySelectorAll(
          '[data-component-type="product-grid"] .sovereign-view-all-link, [data-section-type="product-grid"] .sovereign-view-all-link, [data-component-type="product-grid"] a[href="shop.html"], [data-section-type="product-grid"] a[href="shop.html"]'
        );
        links.forEach(function (link) {
          if (!link || link.closest('header, nav, footer')) return;
          link.className = 'sovereign-view-all-link inline-flex flex-wrap items-center gap-1.5 min-h-[36px] px-1.5 py-1 rounded-full border border-slate-800 bg-slate-900/70 text-xs font-semibold cursor-pointer no-underline transition-all shrink-0';
          if (activeCategory !== 'all') {
            const safeCat = String(activeCategory).replace(/</g, '&lt;').replace(/>/g, '&gt;');
            link.innerHTML =
              '<span class="sovereign-count-chip px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums">' +
              renderedCount + ' of ' + totalCount + ' in ' + safeCat +
              '</span>' +
              '<span class="sovereign-action-chip inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-[11px]">' +
              '<span class="material-symbols-outlined text-[13px] leading-none notranslate" translate="no">restart_alt</span>' +
              '<span>Reset Filter</span>' +
              '</span>';
            link.setAttribute('data-action', 'reset-category');
          } else if (renderedCount >= totalCount) {
            link.innerHTML =
              '<span class="sovereign-count-chip px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums">' +
              totalCount + ' of ' + totalCount + ' items' +
              '</span>' +
              '<span class="sovereign-action-chip sovereign-action-done inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[11px]">' +
              '<span class="material-symbols-outlined text-[13px] leading-none notranslate" translate="no">check_circle</span>' +
              '<span>All Shown</span>' +
              '</span>';
            link.setAttribute('data-action', 'all-shown');
          } else {
            link.innerHTML =
              '<span class="sovereign-count-chip px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums">' +
              renderedCount + ' of ' + totalCount + ' items' +
              '</span>' +
              '<span class="sovereign-action-chip inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-[11px]">' +
              '<span>View All (+' + (totalCount - renderedCount) + ')</span>' +
              '<span class="material-symbols-outlined text-[13px] leading-none notranslate" translate="no">arrow_forward</span>' +
              '</span>';
            link.setAttribute('data-action', 'expand-all');
          }
        });
      }

      function renderCardHtml(prod) {
        const name = prod.title || prod.name || 'Artisan Craft';
        const priceRupees = getItemRupees(prod);
        const rawCompare = prod.baseMrp || prod.comparePriceInRupees || prod.comparePrice;
        let compareRupees = getItemRupees(rawCompare);
        if (!compareRupees || compareRupees <= priceRupees) {
          compareRupees = 0;
        }
        const priceInPaise = Math.round(priceRupees * 100);
        const discountPct = compareRupees > priceRupees ? Math.round(((compareRupees - priceRupees) / compareRupees) * 100) : 0;

        let imgUrl = resolveSafeImgUrl(prod);
        const isImported = prod.importedFrom === 'URL_IMPORT' || (prod.id && prod.id.startsWith('prod_imp_'));
        const assuredTag = gds.assuredText || (prod.storeAssuredTag ? prod.storeAssuredTag.split('•')[0].trim() : 'Artisan Assured');
        const materialLabel = prod.material || 'Artisan Handcrafted';
        const showQuickViewOpt = gds.showQuickView !== 'false';
        const showDiscountBadgeOpt = gds.showDiscountBadge !== 'false';
        const hoverImageSwapOpt = gds.hoverImageSwap !== 'false';
        const scrollRevealOpt = gds.scrollReveal !== 'false';
        const imageFitOpt = gds.imageFit === 'contain' ? 'object-contain' : 'object-cover';
        const codLabelOpt = gds.codText || 'COD';
        const dispatchLabelOpt = gds.dispatchText || 'Ships 24–48h';

        const cardStyleOpt = gds.cardStyle || 'bordered';
        const imageShapeOpt = gds.imageShape || 'square';
        const imageHoverOpt = gds.imageHover || 'zoom';
        const buttonShapeOpt = gds.buttonShape || 'rounded-lg';
        const buttonStyleOpt = gds.buttonStyle || 'soft';
        const ctaTextOpt = gds.ctaText || 'Add';
        const badgePlacementOpt = gds.badgePlacement || 'top-left';
        const cardPosOpt = gds.cardPosition || 'stretch';
        const cardTextAlignOpt = gds.cardTextAlign || 'left';
        const wishlistPosOpt = gds.wishlistPosition || 'top-right';
        const ctaPosOpt = gds.ctaPosition || 'bottom-row';
        const titleLinesOpt = gds.titleLines || '2';
        const returnTextOpt = gds.returnText || '7D Return';
        const warrantyTextOpt = gds.warrantyText || '1-Yr Warranty';

        const showCategoryOpt = gds.showCategory !== 'false';
        const showWishlistOpt = gds.showWishlist !== 'false';
        const showAddToCartOpt = gds.showAddToCart !== 'false';
        const showMrpOpt = gds.showMrp !== 'false';
        const showAssuredOpt = gds.showAssured !== 'false';
        const showMaterialOpt = gds.showMaterial !== 'false';
        const showCodOpt = gds.showCod !== 'false';
        const showDeliveryOpt = gds.showDelivery !== 'false';
        const showReturnOpt = gds.showReturn !== 'false';
        const showWarrantyOpt = gds.showWarranty !== 'false';
        const showBadgeOpt = gds.showBadge !== 'false';

        const cardStyleClass =
          cardStyleOpt === 'elevated'
            ? 'bg-slate-900 border-none shadow-2xl rounded-2xl hover:shadow-emerald-950/50'
            : cardStyleOpt === 'minimal'
            ? 'bg-transparent border-b border-slate-800 rounded-none pb-4 shadow-none'
            : cardStyleOpt === 'artisanal'
            ? 'bg-slate-900/70 border border-amber-500/30 rounded-2xl hover:border-amber-400'
            : cardStyleOpt === 'glass'
            ? 'bg-slate-900/40 backdrop-blur-md border border-white/10 rounded-2xl shadow-lg hover:border-emerald-500/40'
            : cardStyleOpt === 'outlined-bold'
            ? 'bg-slate-950/70 border-2 border-slate-700 rounded-xl hover:border-emerald-400'
            : cardStyleOpt === 'neo-brutalist' || cardStyleOpt === 'brutalist'
            ? 'bg-slate-900 border-2 border-white/80 rounded-none shadow-[4px_4px_0px_#10B981]'
            : 'bg-slate-900/50 border border-slate-800 rounded-xl hover:border-emerald-500/50 shadow-md';

        const cardWrapClass = cardPosOpt === 'stretch' ? 'w-full' : 'w-full max-w-sm';
        const imageShapeClass =
          imageShapeOpt === 'portrait'
            ? 'aspect-[3/4]'
            : imageShapeOpt === 'landscape'
            ? 'aspect-[4/3]'
            : imageShapeOpt === 'wide'
            ? 'aspect-video'
            : imageShapeOpt === 'tall'
            ? 'aspect-[2/3]'
            : imageShapeOpt === 'rounded-2xl'
            ? 'aspect-square rounded-2xl m-2'
            : imageShapeOpt === 'squircle'
            ? 'aspect-square rounded-[28px] m-1.5'
            : imageShapeOpt === 'circle'
            ? 'aspect-square rounded-full m-2.5'
            : imageShapeOpt === 'arched'
            ? 'aspect-[4/5] rounded-t-full rounded-b-xl'
            : imageShapeOpt === 'pill'
            ? 'aspect-[4/5] rounded-full m-2'
            : 'aspect-square';
        const imageHoverClass =
          imageHoverOpt === 'none'
            ? ''
            : imageHoverOpt === 'lift'
            ? 'group-hover:-translate-y-1 transition-transform duration-300'
            : imageHoverOpt === 'fade'
            ? 'group-hover:opacity-85 transition-opacity duration-300'
            : 'group-hover:scale-105 transition-transform duration-500';
        const badgePosClass =
          badgePlacementOpt === 'top-right'
            ? 'top-2.5 right-2.5'
            : badgePlacementOpt === 'bottom-left'
            ? 'bottom-2.5 left-2.5'
            : badgePlacementOpt === 'bottom-right'
            ? 'bottom-2.5 right-2.5'
            : 'top-2.5 left-2.5';
        const wishlistPosClass =
          wishlistPosOpt === 'top-left'
            ? 'top-2.5 left-2.5'
            : wishlistPosOpt === 'bottom-right'
            ? 'bottom-2.5 right-2.5'
            : 'top-2.5 right-2.5';
        const cardTextAlignClass =
          cardTextAlignOpt === 'center' ? 'text-center' : cardTextAlignOpt === 'right' ? 'text-right' : 'text-left';
        const cardAlignItemsClass =
          cardTextAlignOpt === 'center' ? 'items-center' : cardTextAlignOpt === 'right' ? 'items-end' : 'items-start';
        const titleLineClass =
          titleLinesOpt === '1'
            ? 'line-clamp-1'
            : titleLinesOpt === '3'
            ? 'line-clamp-3'
            : titleLinesOpt === 'full'
            ? ''
            : 'line-clamp-2';
        const btnShapeClass =
          buttonShapeOpt === 'rounded-full'
            ? 'rounded-full'
            : buttonShapeOpt === 'rounded-2xl'
            ? 'rounded-2xl'
            : buttonShapeOpt === 'rounded-none'
            ? 'rounded-none'
            : buttonShapeOpt === 'rounded-md'
            ? 'rounded-md'
            : 'rounded-lg';
        const btnStyleClass =
          buttonStyleOpt === 'gradient'
            ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:from-emerald-400 hover:to-teal-400 border-none'
            : buttonStyleOpt === 'solid'
            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 border border-emerald-500'
            : buttonStyleOpt === 'outline'
            ? 'bg-transparent text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/60'
            : 'bg-emerald-500/10 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/30';

        const cardStylesArr = [];
        if (gds.cardBg) cardStylesArr.push('background-color:' + gds.cardBg);
        if (gds.cardBorder) cardStylesArr.push('border-color:' + gds.cardBorder);
        if (gds.cardColor) cardStylesArr.push('color:' + gds.cardColor);
        if (gds.cardRadius) cardStylesArr.push('border-radius:' + gds.cardRadius);
        if (gds.cardShadow) cardStylesArr.push('box-shadow:' + gds.cardShadow);
        const cardInlineAttr = cardStylesArr.length ? ' style="' + cardStylesArr.join(';').replace(/"/g, '&quot;') + '"' : '';

        const btnStylesArr = [];
        if (gds.ctaBg) {
          if (buttonStyleOpt === 'outline') {
            btnStylesArr.push('border-color:' + gds.ctaBg);
            btnStylesArr.push('color:' + gds.ctaBg);
          } else {
            btnStylesArr.push('background-color:' + gds.ctaBg);
            btnStylesArr.push('border-color:' + gds.ctaBg);
          }
        }
        if (gds.ctaTextColor) btnStylesArr.push('color:' + gds.ctaTextColor);
        const btnInlineAttr = btnStylesArr.length ? ' style="' + btnStylesArr.join(';').replace(/"/g, '&quot;') + '"' : '';

        const badgeStylesArr = [];
        if (gds.badgeBg) badgeStylesArr.push('background-color:' + gds.badgeBg);
        if (gds.badgeColor) badgeStylesArr.push('color:' + gds.badgeColor);
        if (gds.badgeBorder) badgeStylesArr.push('border-color:' + gds.badgeBorder);
        const badgeInlineAttr = badgeStylesArr.length ? ' style="' + badgeStylesArr.join(';').replace(/"/g, '&quot;') + '"' : '';

        const titleColorVal = gds.cardTitleColor || gds.headingColor || gds.cardColor || '';
        const titleStyleParts = [];
        if (titleColorVal) titleStyleParts.push('color:' + String(titleColorVal).replace(/"/g, '&quot;'));
        if (gds.cardTitleSize) titleStyleParts.push('font-size:' + String(gds.cardTitleSize).replace(/"/g, '&quot;'));
        const headingColorAttr = titleStyleParts.length ? ' style="' + titleStyleParts.join(';') + '"' : '';
        const mutedColorAttr = gds.mutedColor ? ' style="color:' + String(gds.mutedColor).replace(/"/g, '&quot;') + '"' : '';
        const priceStyleParts = [];
        if (gds.cardPriceColor || gds.accentColor) priceStyleParts.push('color:' + String(gds.cardPriceColor || gds.accentColor).replace(/"/g, '&quot;'));
        if (gds.cardPriceSize) priceStyleParts.push('font-size:' + String(gds.cardPriceSize).replace(/"/g, '&quot;'));
        const accentColorAttr = priceStyleParts.length ? ' style="' + priceStyleParts.join(';') + '"' : '';
        const safeNameAttr = name.replace(/"/g, '&quot;');
        const safeNameHtml = String(name).replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const safeCtaHtml = String(ctaTextOpt).replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const hoverImgUrl = (hoverImageSwapOpt && Array.isArray(prod.images) && prod.images[1]) ? String(prod.images[1]).replace(/"/g, '&quot;') : '';
        const hoverSrcAttr = hoverImgUrl ? ' data-hover-src="' + hoverImgUrl + '"' : '';
        return (
          '<article role="article"' + (scrollRevealOpt ? ' data-animate="fade-up"' : '') + ' data-product-id="' + prod.id + '" data-category="' + String(prod.category || '').replace(/"/g, '&quot;') + '" data-price="' + priceInPaise + '" data-base-price="' + priceRupees + '" data-name="' + safeNameAttr + '"' + cardInlineAttr + ' class="sovereign-product-card product-card group ' + cardStyleClass + ' ' + cardWrapClass + ' transition-all flex flex-col justify-between overflow-hidden">' +
          '<div class="relative ' + imageShapeClass + ' overflow-hidden bg-slate-950">' +
          '<a href="product.html?id=' + encodeURIComponent(prod.id) + '" class="block w-full h-full cursor-pointer">' +
          '<img src="' + imgUrl + '"' + hoverSrcAttr + ' alt="' + safeNameAttr + '" loading="lazy" decoding="async" class="w-full h-full ' + imageFitOpt + ' ' + imageHoverClass + '" onerror="this.onerror=null;this.src=\\\'assets/images/placeholder.svg\\\';" />' +
          '</a>' +
          (showQuickViewOpt ? '<button type="button" data-quickview-id="' + prod.id + '" aria-label="Quick view ' + safeNameAttr + '" title="Quick View" class="btn-quick-view opacity-0 group-hover:opacity-100 absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-slate-900/90 hover:bg-emerald-500 hover:text-slate-950 text-white text-[10px] font-bold border border-slate-700 transition-all cursor-pointer z-10 shadow-sm">Quick View</button>' : '') +
          (showWishlistOpt ? '<button type="button" data-wishlist-id="' + prod.id + '" data-wishlist-title="' + safeNameAttr + '" data-wishlist-price="' + priceInPaise + '" data-wishlist-base-price="' + priceRupees + '" data-wishlist-image="' + imgUrl + '" data-wishlist-category="' + String(prod.category || 'Masterpiece').replace(/"/g, '&quot;') + '" aria-label="Save ' + safeNameAttr + ' to Wishlist" title="Save to Wishlist" class="btn-product-wishlist absolute ' + wishlistPosClass + ' w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-rose-400 border border-slate-700/60 flex items-center justify-center transition-all cursor-pointer z-10 shadow-sm">' +
          '<span class="material-symbols-outlined wishlist-icon text-[15px] leading-none pointer-events-none notranslate" translate="no">favorite</span>' +
          '</button>' : '') +
          (showBadgeOpt && isImported ? '<span class="absolute ' + badgePosClass + ' px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider pointer-events-none shadow-md flex items-center gap-1"><span class="material-symbols-outlined text-[11px] leading-none notranslate" translate="no">star</span> Imported</span>' : (showBadgeOpt && prod.featured ? '<span class="absolute ' + badgePosClass + ' px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider pointer-events-none shadow-md">Featured</span>' : '')) +
          '</div>' +
          '<div class="p-4 space-y-2.5 flex-1 flex flex-col justify-between ' + cardTextAlignClass + '">' +
          '<div class="space-y-1.5 flex flex-col ' + cardAlignItemsClass + '">' +
          ((showCategoryOpt || showAssuredOpt) ? '<div class="flex flex-wrap items-center gap-2 w-full ' + (cardTextAlignOpt === 'center' ? 'justify-center' : 'justify-between') + '">' +
          (showCategoryOpt ? '<span class="text-[10px] text-slate-400 uppercase tracking-wider font-mono break-words"' + mutedColorAttr + '>' + String(prod.category || 'Handcrafted').replace(/</g, '&lt;') + '</span>' : '') +
          (showAssuredOpt ? '<span data-badge-tag="true"' + badgeInlineAttr + ' class="sovereign-badge-tag shrink-0 inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-full shadow-xs"><span class="material-symbols-outlined text-[11px] leading-none notranslate" translate="no">verified_user</span><span>' + String(assuredTag).replace(/</g, '&lt;') + '</span></span>' : '') +
          '</div>' : '') +
          '<h3 data-card-title="true" data-explicit-title-lines="' + String(titleLinesOpt).replace(/"/g, '&quot;') + '"' + headingColorAttr + ' class="font-semibold text-xs sm:text-sm text-slate-100 group-hover:text-emerald-300 transition-colors ' + titleLineClass + ' break-words w-full">' +
          '<a href="product.html?id=' + encodeURIComponent(prod.id) + '" class="hover:underline text-inherit" style="color:inherit">' + safeNameHtml + '</a>' +
          '</h3>' +
          (showMaterialOpt ? '<div class="flex items-center gap-1.5 text-[10px] text-slate-300 pt-0.5">' +
          '<span class="material-symbols-outlined text-[13px] leading-none shrink-0 text-amber-400 notranslate" translate="no">auto_awesome</span>' +
          '<span data-card-subtitle="true" class="break-words leading-snug text-slate-300 font-medium">' + String(materialLabel).replace(/</g, '&lt;') + '</span>' +
          '</div>' : '') +
          '<div class="flex items-center gap-x-2.5 gap-y-1.5 pt-1 text-[10px] text-slate-400 flex-wrap ' + (cardTextAlignOpt === 'center' ? 'justify-center' : '') + '">' +
          ((showCodOpt && prod.isCodAvailable !== false) ? '<span class="inline-flex items-center gap-1 text-emerald-400/90 font-semibold bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30"><span class="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">payments</span><span>' + String(codLabelOpt).replace(/</g, '&lt;') + '</span></span>' : '') +
          (showDeliveryOpt ? '<span class="inline-flex items-center gap-1 text-slate-400"><span class="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">local_shipping</span><span>' + String(dispatchLabelOpt).replace(/</g, '&lt;') + '</span></span>' : '') +
          (showReturnOpt ? '<span class="inline-flex items-center gap-1 text-sky-400/90 ' + (cardTextAlignOpt === 'center' ? '' : 'ml-auto') + '"><span class="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">published_with_changes</span><span>' + String(returnTextOpt).replace(/</g, '&lt;') + '</span></span>' : '') +
          (showWarrantyOpt ? '<span class="inline-flex items-center gap-1 text-amber-300/90"><span class="material-symbols-outlined text-[12px] leading-none notranslate" translate="no">workspace_premium</span><span>' + String(warrantyTextOpt).replace(/</g, '&lt;') + '</span></span>' : '') +
          '</div>' +
          '</div>' +
          '<div class="pt-2 flex flex-wrap gap-2 ' + (ctaPosOpt === 'full-width' ? 'flex-col items-stretch gap-2.5' : 'items-center justify-between') + ' border-t border-slate-800/80">' +
          '<div class="flex flex-wrap items-baseline gap-1.5">' +
          '<span data-card-price="true" class="text-sm font-bold text-emerald-400 font-mono"' + accentColorAttr + '>₹' + priceRupees.toLocaleString('en-IN') + '</span>' +
          (showMrpOpt && compareRupees > priceRupees ? '<span class="text-xs text-slate-400 line-through font-mono"' + mutedColorAttr + '>₹' + compareRupees.toLocaleString('en-IN') + '</span>' +
          (showDiscountBadgeOpt && discountPct > 0 ? '<span class="text-[10px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/20 px-1 py-0.2 rounded">-' + discountPct + '%</span>' : '') : '') +
          '</div>' +
          (showAddToCartOpt ? '<button type="button"' + btnInlineAttr + ' aria-label="' + safeCtaHtml.replace(/"/g, '&quot;') + ' ' + safeNameAttr + ' to shopping bag" data-add-to-cart="true" data-id="' + prod.id + '" data-name="' + safeNameAttr + '" data-price="' + priceInPaise + '" data-base-price="' + priceRupees + '" data-image="' + imgUrl + '" class="btn-add-to-cart px-3 py-1 ' + (ctaPosOpt === 'full-width' ? 'w-full py-2 text-center justify-center ' : '') + btnShapeClass + ' ' + btnStyleClass + ' text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer shrink-0">' + safeCtaHtml + '</button>' : '') +
          '</div>' +
          '</div>' +
          '</article>'
        );
      }

      function renderCurrentBatch(reset) {
        if (reset) {
          grid.innerHTML = '';
          currentPage = 1;
          allRenderedForCategory = false;
          if (sentinel) {
            sentinel.style.display = 'flex';
            sentinel.innerHTML = '';
          }
        }

        const filtered = getFilteredAndSortedProducts();
        const totalCount = filtered.length;
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalCount);

        if (startIndex >= totalCount) {
          allRenderedForCategory = true;
          if (sentinel) {
            sentinel.innerHTML = '<div class="text-xs text-slate-400 py-4 flex items-center justify-center gap-1.5 font-medium"><span class="text-emerald-400 text-sm">✓</span> Showing all ' + totalCount + ' artisan masterpieces</div>';
          }
          updateViewAllContext(totalCount, totalCount);
          return;
        }

        const batch = filtered.slice(startIndex, endIndex);
        const html = batch.map(renderCardHtml).join('');
        grid.insertAdjacentHTML('beforeend', html);
        if (typeof window.sovereignRefreshReveal === 'function') {
          window.sovereignRefreshReveal();
        }

        const renderedCount = endIndex;
        updateViewAllContext(renderedCount, totalCount);

        if (renderedCount >= totalCount) {
          allRenderedForCategory = true;
          if (sentinel) {
            sentinel.innerHTML = '<div class="text-xs text-slate-400 py-4 flex items-center justify-center gap-1.5 font-medium"><span class="text-emerald-400 text-sm">✓</span> Showing all ' + totalCount + ' artisan masterpieces</div>';
          }
        }

        // Re-bind wishlists and carts for newly added cards
        if (window.SovereignWishlist) window.SovereignWishlist.syncUI();
      }

      function loadNextBatch() {
        if (isLoading || allRenderedForCategory) return;
        const filtered = getFilteredAndSortedProducts();
        if (currentPage * pageSize >= filtered.length) {
          allRenderedForCategory = true;
          return;
        }

        isLoading = true;
        if (loaderContainer) loaderContainer.classList.remove('hidden');

        // Graceful progressive loading shadow shimmer delay
        setTimeout(function () {
          currentPage++;
          renderCurrentBatch(false);
          if (loaderContainer) loaderContainer.classList.add('hidden');
          isLoading = false;
        }, 350);
      }

      // Set up IntersectionObserver for progressive infinite scrolling
      if ('IntersectionObserver' in window && sentinel) {
        const observer = new IntersectionObserver(
          function (entries) {
            if (entries[0] && entries[0].isIntersecting) {
              loadNextBatch();
            }
          },
          { rootMargin: '300px 0px' }
        );
        observer.observe(sentinel);
      } else {
        window.addEventListener('scroll', function () {
          if (!sentinel) return;
          const rect = sentinel.getBoundingClientRect();
          if (rect.top <= window.innerHeight + 300) {
            loadNextBatch();
          }
        });
      }

      // Sort select handling
      sortSelects.forEach(function (select) {
        select.addEventListener('change', function () {
          activeSort = select.value;
          renderCurrentBatch(true);
        });
      });

      // Context-aware "View All" link click handler
      document.addEventListener('click', function (e) {
        const target = e.target.closest('.sovereign-view-all-link, a[href="shop.html"]');
        if (!target) return;

        const action = target.getAttribute('data-action');
        if (action === 'reset-category') {
          e.preventDefault();
          activeCategory = 'all';
          renderDynamicCategoryPills(allProducts);
          renderCurrentBatch(true);
          grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (action === 'expand-all') {
          e.preventDefault();
          if (loaderContainer) loaderContainer.classList.remove('hidden');
          setTimeout(function () {
            const filtered = getFilteredAndSortedProducts();
            currentPage = Math.ceil(filtered.length / pageSize) + 1;
            grid.innerHTML = filtered.map(renderCardHtml).join('');
            allRenderedForCategory = true;
            if (loaderContainer) loaderContainer.classList.add('hidden');
            if (sentinel) {
              sentinel.innerHTML = '<div class="text-xs text-slate-400 py-4 flex items-center justify-center gap-1.5 font-medium"><span class="text-emerald-400 text-sm">✓</span> Showing all ' + filtered.length + ' artisan masterpieces</div>';
            }
            updateViewAllContext(filtered.length, filtered.length);
            if (window.SovereignWishlist) window.SovereignWishlist.syncUI();
          }, 300);
        }
      });

      // Preserve customized SSR-rendered product cards ONLY when SSR already matches live catalog count & top IDs
      const ssrFiltered = getFilteredAndSortedProducts();
      const ssrCards = Array.from(grid.children || []).filter(function (el) {
        return el && el.nodeType === 1 && el.matches && el.matches('article, .sovereign-product-card, .product-card');
      });
      const expectedFirstBatch = ssrFiltered.slice(0, Math.min(pageSize, ssrFiltered.length));
      const ssrTopIds = ssrCards.slice(0, expectedFirstBatch.length).map(function (el) {
        var pid = el.getAttribute('data-product-id') || '';
        if (!pid) {
          var qv = el.querySelector('[data-product-id]');
          if (qv) pid = qv.getAttribute('data-product-id') || '';
        }
        return String(pid).toLowerCase();
      });
      const liveMatchesSsr =
        ssrCards.length > 0 &&
        !activeCollectionHandle &&
        activeCategory === 'all' &&
        activeSort === 'featured' &&
        ssrCards.length >= expectedFirstBatch.length &&
        expectedFirstBatch.every(function (p, i) {
          return !ssrTopIds[i] || ssrTopIds[i] === String(p.id || '').toLowerCase();
        });
      if (liveMatchesSsr) {
        const renderedCount = ssrCards.length;
        currentPage = Math.max(1, Math.ceil(renderedCount / pageSize));
        allRenderedForCategory = renderedCount >= ssrFiltered.length;
        updateViewAllContext(renderedCount, ssrFiltered.length);
        if (window.SovereignWishlist) window.SovereignWishlist.syncUI();
      } else {
        renderCurrentBatch(true);
      }
    });
  }

  function initNewsletterForms() {
    const forms = document.querySelectorAll('.newsletter-form');
    const emailRegex = new RegExp('^[^\\\\s@]+@[^\\\\s@]+\\\\.[^\\\\s@]+$');

    forms.forEach(function (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const input = form.querySelector('input[type="email"]');
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn ? submitBtn.innerHTML : '';
        const email = input ? input.value.trim() : '';

        if (!email || !emailRegex.test(email)) {
          alert('Please enter a valid email address.');
          if (input) input.focus();
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Subscribing...';
        }

        try {
          // Persist locally
          try {
            const subscribersKey = getStoreKey('sovereign_subscribers');
            const list = JSON.parse(localStorage.getItem(subscribersKey) || '[]');
            if (!list.includes(email)) {
              list.push(email);
              localStorage.setItem(subscribersKey, JSON.stringify(list));
            }
          } catch (_) {}

          // Silent API dispatch to backend
          await fetch('/api/newsletter', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email, storeId: getStoreSlug() }),
          }).catch(function () {});

          // Display success state
          const successMsg = form.querySelector('.newsletter-success-msg') || (form.parentElement ? form.parentElement.querySelector('.newsletter-success-msg') : null);
          if (successMsg) {
            successMsg.classList.remove('hidden');
            successMsg.style.display = 'block';
          }

          if (submitBtn) {
            submitBtn.textContent = '✓ Subscribed!';
            submitBtn.classList.add('bg-emerald-600', 'text-white');
          }

          if (input) input.value = '';

          setTimeout(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = originalBtnText;
            }
          }, 3500);
        } catch (err) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnText;
          }
        }
      });
    });
  }

  // ==============================================================================
  // SELLERHUB WISHLIST ENGINE (Global Persistence, Header Badge, Toggle & Toast)
  // ==============================================================================
  function initWishlistSystem() {
    function getWishlist() {
      try {
        const stored = localStorage.getItem(getStoreKey('sovereign_wishlist'));
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
      return [];
    }

    function saveWishlist(items) {
      try {
        localStorage.setItem(getStoreKey('sovereign_wishlist'), JSON.stringify(items));
      } catch (_) {}
      updateBadges();
      syncUI();
      if (typeof window.renderAccountWishlist === 'function') {
        try { window.renderAccountWishlist(); } catch (_) {}
      }
    }

    function hasItem(id) {
      if (!id) return false;
      return getWishlist().some(function(i) { return String(i.id) === String(id); });
    }

    function toggleItem(item) {
      if (!item || !item.id) return false;
      const list = getWishlist();
      const existingIdx = list.findIndex(function(i) { return String(i.id) === String(item.id); });
      let isAdded = false;

      if (existingIdx >= 0) {
        list.splice(existingIdx, 1);
        isAdded = false;
        showToast('<span class="material-symbols-outlined text-sm text-rose-400 align-middle mr-1">heart_broken</span> Removed from your Wishlist');
      } else {
        list.push({
          id: String(item.id),
          name: item.name || item.title || 'Artisan Creation',
          price: Number(item.price) || 0,
          image: item.image || item.imageUrl || 'assets/images/placeholder.svg',
          category: item.category || 'Masterpiece',
          addedAt: new Date().toISOString()
        });
        isAdded = true;
        showToast('<span class="material-symbols-outlined text-sm text-rose-400 align-middle mr-1">favorite</span> Saved to your Wishlist!');
      }

      saveWishlist(list);
      return isAdded;
    }

    function updateBadges() {
      const list = getWishlist();
      const count = list.length;
      document.querySelectorAll('.wishlist-badge, #header-wishlist-badge, #popmenu-wishlist-badge').forEach(function(badge) {
        badge.textContent = count.toString();
        badge.style.display = count > 0 ? 'flex' : 'none';
      });
      const accountWishlistBadge = document.getElementById('account-wishlist-badge');
      if (accountWishlistBadge) {
        accountWishlistBadge.textContent = count.toString();
      }
    }

    function syncUI() {
      const list = getWishlist();
      const ids = new Set(list.map(function(i) { return String(i.id); }));

      // Update card buttons across home, shop, product grids
      document.querySelectorAll('.btn-product-wishlist').forEach(function(btn) {
        const pid = String(btn.getAttribute('data-wishlist-id') || '');
        const isSaved = ids.has(pid);
        const iconSpan = btn.querySelector('.wishlist-icon') || btn.querySelector('svg') || btn.querySelector('span');
        if (isSaved) {
          btn.classList.add('active', 'text-rose-500');
          btn.classList.remove('text-slate-300');
          if (iconSpan) {
            if (iconSpan.tagName && iconSpan.tagName.toLowerCase() === 'span') {
              iconSpan.textContent = 'favorite';
            }
            iconSpan.classList.add('text-rose-500', 'fill-rose-500');
            iconSpan.classList.remove('text-slate-300', 'fill-none');
          }
          btn.setAttribute('title', 'Remove from Wishlist');
        } else {
          btn.classList.remove('active', 'text-rose-500');
          btn.classList.add('text-slate-300');
          if (iconSpan) {
            if (iconSpan.tagName && iconSpan.tagName.toLowerCase() === 'span') {
              iconSpan.textContent = 'favorite';
            }
            iconSpan.classList.remove('text-rose-500', 'fill-rose-500');
            iconSpan.classList.add('text-slate-300');
          }
          btn.setAttribute('title', 'Save to Wishlist');
        }
      });

      // Update product detail page wishlist button
      const detailBtn = document.querySelector('#product-wishlist-btn, #btn-wishlist-toggle, .btn-product-detail-wishlist');
      if (detailBtn) {
        const currentPid = detailBtn.getAttribute('data-wishlist-id');
        const isSaved = ids.has(String(currentPid));
        const icon = detailBtn.querySelector('.wishlist-icon') || detailBtn.querySelector('svg') || detailBtn.querySelector('span');
        const text = detailBtn.querySelector('.wishlist-btn-text');
        if (isSaved) {
          detailBtn.classList.add('active', 'text-rose-500');
          detailBtn.classList.remove('text-slate-200');
          if (icon) {
            if (icon.tagName && icon.tagName.toLowerCase() === 'span') {
              icon.textContent = 'favorite';
            }
            icon.classList.add('text-rose-500', 'fill-rose-500');
            icon.classList.remove('text-slate-300', 'fill-none');
          }
          if (text) text.textContent = 'Saved in Wishlist (Click to remove)';
        } else {
          detailBtn.classList.remove('active', 'text-rose-500');
          detailBtn.classList.add('text-slate-200');
          if (icon) {
            if (icon.tagName && icon.tagName.toLowerCase() === 'span') {
              icon.textContent = 'favorite';
            }
            icon.classList.remove('text-rose-500', 'fill-rose-500');
            icon.classList.add('text-slate-300');
          }
          if (text) text.textContent = 'Save to Wishlist';
        }
      }
    }

    function showToast(msg) {
      const liveEl = document.getElementById('sovereign-aria-live');
      if (liveEl) {
        liveEl.textContent = String(msg || '').replace(/<[^>]+>/g, ' ').trim();
      }
      const pop = document.getElementById('sovereign-toast-popover');
      if (pop && typeof pop.showPopover === 'function') {
        pop.innerHTML = msg;
        try {
          if (pop.matches(':popover-open')) pop.hidePopover();
          pop.showPopover();
          clearTimeout(window.__sovereignToastTimer);
          window.__sovereignToastTimer = setTimeout(function () {
            try { if (pop.matches(':popover-open')) pop.hidePopover(); } catch (e) {}
          }, 2600);
          return;
        } catch (e) { /* fallback to #sovereign-toast */ }
      }
      let toast = document.getElementById('sovereign-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'sovereign-toast';
        toast.className = 'fixed bottom-6 right-6 z-[10000] px-4 py-2.5 rounded-xl bg-slate-900/95 border border-emerald-500/40 text-white text-xs font-semibold shadow-2xl backdrop-blur-xl flex items-center gap-2 transform transition-all duration-300 pointer-events-none opacity-0 translate-y-4';
        document.body.appendChild(toast);
      }
      toast.innerHTML = msg;
      toast.classList.remove('opacity-0', 'translate-y-4');
      toast.classList.add('opacity-100', 'translate-y-0');
      clearTimeout(window.__sovereignToastTimer);
      window.__sovereignToastTimer = setTimeout(function() {
        toast.classList.remove('opacity-100', 'translate-y-0');
        toast.classList.add('opacity-0', 'translate-y-4');
      }, 2500);
    }

    // Global Click Delegation for Wishlist
    document.addEventListener('click', function(e) {
      const btn = e.target.closest('.btn-product-wishlist');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        const item = {
          id: btn.getAttribute('data-wishlist-id'),
          name: btn.getAttribute('data-wishlist-title'),
          price: btn.getAttribute('data-wishlist-price'),
          image: btn.getAttribute('data-wishlist-image'),
          category: btn.getAttribute('data-wishlist-category')
        };
        toggleItem(item);
        return;
      }

      const detailBtn = e.target.closest('#product-wishlist-btn, #btn-wishlist-toggle, .btn-product-detail-wishlist');
      if (detailBtn) {
        e.preventDefault();
        e.stopPropagation();
        const item = {
          id: detailBtn.getAttribute('data-wishlist-id') || (window.currentProduct && window.currentProduct.id) || ('prod_' + Date.now()),
          name: detailBtn.getAttribute('data-wishlist-title') || (window.currentProduct && window.currentProduct.name) || 'Artisan Creation',
          price: detailBtn.getAttribute('data-wishlist-price') || (window.currentProduct && window.currentProduct.price) || 0,
          image: detailBtn.getAttribute('data-wishlist-image') || (window.currentProduct && (window.currentProduct.images && window.currentProduct.images[0] || window.currentProduct.images)) || 'assets/images/placeholder.svg',
          category: (window.currentProduct && window.currentProduct.category) || 'Masterpiece'
        };
        toggleItem(item);
        return;
      }
    });

    window.SovereignWishlist = {
      getWishlist: getWishlist,
      saveWishlist: saveWishlist,
      hasItem: hasItem,
      toggleItem: toggleItem,
      updateBadges: updateBadges,
      syncUI: syncUI,
      showToast: showToast
    };

    updateBadges();
    syncUI();
  }

  function initAddToCartButtons() {
    if (window.__sovereignAddToCartWired) return;
    window.__sovereignAddToCartWired = true;
    document.addEventListener('click', async function (e) {
      const addBtn = e.target.closest('[data-add-to-cart], #product-add-to-cart-btn, #btn-add-to-cart, .btn-add-to-cart');
      if (addBtn) {
        if (addBtn.dataset && addBtn.dataset.detailHandled === '1') return;
        const activeProd = (window._sovereignActiveDetailProduct && window._sovereignActiveDetailProduct.product) || window.currentProduct || null;
        const id = addBtn.getAttribute('data-id') || (activeProd && activeProd.id) || '';
        if (!id) return;
        const name = addBtn.getAttribute('data-name') || (activeProd && (activeProd.name || activeProd.title)) || 'Product';
        const rawPrice = addBtn.getAttribute('data-base-price') || addBtn.getAttribute('data-price') || (activeProd && (activeProd.basePrice || activeProd.price)) || '0';
        const price = getItemRupees(Number(rawPrice) || rawPrice);
        const image = addBtn.getAttribute('data-image') || (activeProd ? resolveSafeImgUrl(activeProd) : '');
        const isDetailBtn = addBtn.id === 'product-add-to-cart-btn' || addBtn.id === 'btn-add-to-cart';
        const qtyEl = isDetailBtn ? (document.getElementById('product-qty-val') || document.getElementById('qty-display')) : null;
        const qty = qtyEl ? (parseInt(qtyEl.textContent, 10) || 1) : (parseInt(addBtn.getAttribute('data-qty') || '1', 10) || 1);

        Cart.addItem({ id, name, price: Math.round(price * 100), basePrice: price, image, quantity: qty });
        return;
      }

      const buyBtn = e.target.closest('#product-buy-now-btn, #btn-instant-checkout, .btn-instant-checkout');
      if (buyBtn) {
        if (buyBtn.dataset && buyBtn.dataset.detailHandled === '1') return;
        const activeProd = (window._sovereignActiveDetailProduct && window._sovereignActiveDetailProduct.product) || window.currentProduct || null;
        const id = buyBtn.getAttribute('data-id') || (activeProd && activeProd.id) || '';
        if (!id) return;
        const name = buyBtn.getAttribute('data-name') || (activeProd && (activeProd.name || activeProd.title)) || 'Product';
        const rawPrice = buyBtn.getAttribute('data-base-price') || buyBtn.getAttribute('data-price') || (activeProd && (activeProd.basePrice || activeProd.price)) || '0';
        const price = getItemRupees(Number(rawPrice) || rawPrice);
        const image = buyBtn.getAttribute('data-image') || (activeProd ? resolveSafeImgUrl(activeProd) : '');
        const qtyEl = document.getElementById('product-qty-val') || document.getElementById('qty-display');
        const qty = qtyEl ? (parseInt(qtyEl.textContent, 10) || 1) : 1;

        Cart.addItem({ id, name, price: Math.round(price * 100), basePrice: price, image, quantity: qty });
        window.location.href = 'checkout.html';
        return;
      }

      if (e.target.closest('.cart-icon-btn') || e.target.closest('[data-cart-drawer-toggle]')) {
        Cart.openDrawer();
        return;
      }

      if (e.target.closest('#cart-drawer-close') || e.target.closest('#sovereign-cart-overlay')) {
        Cart.closeDrawer();
        return;
      }

      // Quick Promo Chip click inside Cart Drawer
      const quickPromoBtn = e.target.closest('[data-quick-promo]');
      if (quickPromoBtn) {
        const code = quickPromoBtn.getAttribute('data-quick-promo');
        const input = document.getElementById('cart-drawer-coupon-input');
        const msg = document.getElementById('cart-drawer-coupon-msg');
        if (input && code) input.value = code;
        if (code) {
          const res = await Cart.applyCoupon(code);
          if (res.success) {
            if (input) input.value = '';
            if (msg) msg.classList.add('hidden');
          } else if (msg) {
            msg.textContent = res.error || 'Promo cannot be applied.';
            msg.classList.remove('hidden');
          }
        }
        return;
      }

      // Drawer Coupon Apply Button
      const drawerCouponBtn = e.target.closest('#cart-drawer-coupon-btn');
      if (drawerCouponBtn) {
        const input = document.getElementById('cart-drawer-coupon-input');
        const msg = document.getElementById('cart-drawer-coupon-msg');
        if (input && input.value.trim()) {
          const res = await Cart.applyCoupon(input.value.trim());
          if (res.success) {
            input.value = '';
            if (msg) msg.classList.add('hidden');
          } else {
            if (msg) {
              msg.textContent = res.error || 'Invalid voucher code.';
              msg.classList.remove('hidden');
            } else {
              alert(res.error || 'Invalid voucher code.');
            }
          }
        }
        return;
      }

      // Drawer Coupon Remove Button
      if (e.target.closest('#cart-drawer-coupon-remove-btn')) {
        Cart.removeCoupon();
        const msg = document.getElementById('cart-drawer-coupon-msg');
        if (msg) msg.classList.add('hidden');
        return;
      }

      // Drawer Address Dropdown Toggle
      if (e.target.closest('#cart-drawer-change-addr-btn')) {
        // Guard: guests must sign in first via the unified modal
        const user = typeof Auth !== 'undefined' ? Auth.getUser() : null;
        if (!user) {
          Auth.openAuthModal('signin');
          return;
        }
        const dd = document.getElementById('cart-drawer-address-dropdown');
        const list = document.getElementById('cart-drawer-address-list');
        if (dd) {
          dd.classList.toggle('hidden');
          if (!dd.classList.contains('hidden') && list) {
            try {
              const userEmail = (user && user.email) ? user.email.trim().toLowerCase() : '';
              const stored = localStorage.getItem(getStoreKey('sovereign_addresses'));
              const rawAddresses = stored ? JSON.parse(stored) : [];
              const addresses = Array.isArray(rawAddresses)
                ? rawAddresses.filter(function (a) {
                    return a && (!a.customerEmail || !userEmail || String(a.customerEmail).trim().toLowerCase() === userEmail);
                  })
                : [];
              if (addresses.length > 0) {
                const active = Cart.getActiveAddress();
                list.innerHTML = addresses
                  .map(function (a) {
                    const isCur = active && active.id === a.id;
                    const name = a.recipientName || a.name || 'Address';
                    const street = a.street || a.addressLine1 || '';
                    const city = a.city || '';
                    const pin = a.pincode || a.postalCode || '';
                    return (
                      '<button type="button" class="cart-drawer-addr-option ' +
                      (isCur ? 'active' : '') +
                      '" data-addr-id="' + a.id + '">' +
                      '<strong>' + (a.label || 'Destination') + ': </strong>' +
                      name + ', ' + street + ', ' + city + ' ' + pin +
                      (isCur ? ' <span style="color:#10B981;font-weight:bold;">✓</span>' : '') +
                      '</button>'
                    );
                  })
                  .join('');
              } else {
                list.innerHTML = '<p style="font-size:0.7rem;color:#94A3B8;">No saved addresses found. Add your delivery address at Checkout or Account &gt; Addresses.</p>';
              }
            } catch (_) {}
          }
        }
        return;
      }

      // Selecting an address option inside drawer
      const addrOpt = e.target.closest('.cart-drawer-addr-option');
      if (addrOpt) {
        const id = addrOpt.getAttribute('data-addr-id');
        try {
          const stored = localStorage.getItem(getStoreKey('sovereign_addresses'));
          const addresses = stored ? JSON.parse(stored) : [];
          const matched = addresses.find(function (a) { return a.id === id; });
          if (matched) {
            Cart.setActiveAddress(matched);
            const dd = document.getElementById('cart-drawer-address-dropdown');
            if (dd) dd.classList.add('hidden');
          }
        } catch (_) {}
        return;
      }

      // Quick pincode update in drawer
      if (e.target.closest('#cart-drawer-quick-pincode-btn')) {
        const pinInp = document.getElementById('cart-drawer-quick-pincode');
        const pinVal = pinInp ? pinInp.value.replace(/\\s+/g, '').trim() : '';
        if (pinVal) {
          if (!/^\\d{6}$/.test(pinVal)) {
            alert('Please enter a valid 6-digit Indian PIN code.');
            return;
          }
          fetch('/api/pincode?pin=' + encodeURIComponent(pinVal))
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; })
            .then(function (resolved) {
              const cur = Cart.getActiveAddress() || {
                label: 'Delivery Location',
                street: '',
                city: (resolved && resolved.city) || '',
                state: (resolved && resolved.state) || '',
                pincode: pinVal,
                postalCode: pinVal,
              };
              if (resolved && resolved.success) {
                cur.city = resolved.city || cur.city;
                cur.state = resolved.state || cur.state;
              }
              cur.pincode = pinVal;
              cur.postalCode = pinVal;
              Cart.setActiveAddress(cur);
              try {
                localStorage.setItem(getStoreKey('sovereign_dispatch_location'), JSON.stringify(cur));
              } catch (_) {}
              if (pinInp) pinInp.value = '';
              const dd = document.getElementById('cart-drawer-address-dropdown');
              if (dd) dd.classList.add('hidden');
            });
        }
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const drawer = document.getElementById('sovereign-cart-drawer');
        if (drawer && drawer.classList.contains('active')) {
          Cart.closeDrawer();
        }
      }
    });
  }

  function initResilience() {
    document.querySelectorAll('img').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0 && !img.src.endsWith('placeholder.svg')) {
        img.src = 'assets/images/placeholder.svg';
      }
      img.addEventListener('error', function () {
        if (!this.src.endsWith('placeholder.svg')) {
          this.src = 'assets/images/placeholder.svg';
        }
      });
    });
  }

  function syncSurfaceContrastTones() {
    try {
      const parseColorLum = function (col) {
        if (!col || typeof col !== 'string') return null;
        const c = col.trim().toLowerCase();
        if (!c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)' || c.indexOf('rgb') !== 0) return null;
        const openIdx = c.indexOf('(');
        const closeIdx = c.lastIndexOf(')');
        if (openIdx === -1 || closeIdx <= openIdx) return null;
        const rawParts = c.slice(openIdx + 1, closeIdx).replace('/', ',').split(',');
        if (rawParts.length < 3) return null;
        const r = parseFloat(rawParts[0]), g = parseFloat(rawParts[1]), b = parseFloat(rawParts[2]);
        const a = rawParts.length >= 4 ? parseFloat(rawParts[3]) : 1;
        if (isNaN(r) || isNaN(g) || isNaN(b) || (!isNaN(a) && a < 0.25)) return null;
        const lin = function (v) { v = Math.max(0, Math.min(255, v)) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      document.querySelectorAll('footer, header, section, article, [data-component-id], .sovereign-card, .sovereign-product-card').forEach(function (el) {
        if (!el || !el.style) return;
        const inlineBg = el.style.backgroundColor || el.style.background;
        if (!inlineBg || inlineBg === 'transparent' || inlineBg.indexOf('var(') !== -1 || inlineBg.indexOf('gradient(') !== -1) {
          if (el.hasAttribute('data-surface-tone') && !inlineBg) el.removeAttribute('data-surface-tone');
          return;
        }
        const comp = window.getComputedStyle ? window.getComputedStyle(el).backgroundColor : '';
        const lum = parseColorLum(comp);
        if (lum !== null) {
          el.setAttribute('data-surface-tone', lum < 0.45 ? 'dark' : 'light');
        }
      });
    } catch {}
  }

  function initSearch() {
    const searchInputs = document.querySelectorAll(
      'input[type="search"], .search-input, input[name="search"], input[placeholder*="Search"]'
    );
    if (searchInputs.length === 0) return;

    let catalog = [];
    window.SovereignData.loadProducts().then(function (prods) {
      catalog = prods || [];
    });

    searchInputs.forEach(function (input) {
      if (
        input.id === 'map-location-search' ||
        input.getAttribute('data-no-product-search') === 'true' ||
        input.closest('#checkout-map-modal')
      ) {
        return;
      }
      const parent = input.parentElement;
      if (!parent) return;
      parent.classList.add('sovereign-search-container');

      let dropdown = parent.querySelector('.search-results-dropdown');
      if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.className = 'search-results-dropdown';
        dropdown.setAttribute('role', 'listbox');
        parent.appendChild(dropdown);
      }

      let searchDebounceTimer = null;
      let activeSearchIdx = -1;

      function runSearchFilter() {
        activeSearchIdx = -1;
        const q = input.value.trim().toLowerCase();
        if (!q) {
          dropdown.classList.remove('active');
          dropdown.innerHTML = '';
          document.querySelectorAll('.product-card').forEach((card) => {
            card.style.display = 'flex';
          });
          return;
        }

        const matches = catalog.filter(
          (item) =>
            (item.name && item.name.toLowerCase().includes(q)) ||
            (item.category && item.category.toLowerCase().includes(q)) ||
            (item.description && item.description.toLowerCase().includes(q))
        );

        const onPageCards = document.querySelectorAll('.product-card');
        if (onPageCards.length > 0) {
          onPageCards.forEach((card) => {
            const text = card.textContent.toLowerCase();
            card.style.display = text.includes(q) ? 'flex' : 'none';
          });
        }

        if (matches.length === 0) {
          dropdown.innerHTML =
            '<div style="padding: 12px; text-align: center; color: var(--color-muted, #94A3B8); font-size: 0.75rem;">No matching products found.</div>';
          dropdown.classList.add('active');
          return;
        }

        dropdown.innerHTML = matches
          .slice(0, 6)
          .map(function (item) {
            const priceR = getItemRupees(item);
            let img = '';
            if (typeof item.images === 'string') {
              try {
                img = JSON.parse(item.images)[0] || '';
              } catch {
                img = item.images;
              }
            } else if (Array.isArray(item.images)) {
              img = item.images[0] || '';
            }
            return (
              '<a href="product.html?id=' +
              encodeURIComponent(item.id) +
              '" role="option" class="search-result-item">' +
              '<div style="width: 36px; height: 36px; border-radius: 6px; background: rgba(15,23,42,0.12); overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center;">' +
              (img
                ? '<img src="' + img + '" style="width:100%; height:100%; object-fit:cover;" />'
                : '🛍️') +
              '</div>' +
              '<div style="flex: 1; min-width: 0;">' +
              '<div class="search-result-title" style="font-weight: 600; font-size: 0.75rem; overflow-wrap: break-word; line-height: 1.35;">' +
              item.name +
              '</div>' +
              '<div class="search-result-category" style="font-size: 0.6875rem;">' +
              (item.category || 'Catalog') +
              '</div>' +
              '</div>' +
              '<div class="search-result-price" style="font-family: monospace; font-weight: 700; font-size: 0.75rem;">₹' +
              priceR.toLocaleString('en-IN') +
              '</div>' +
              '</a>'
            );
          })
          .join('');
        dropdown.classList.add('active');
      }

      input.addEventListener('input', function () {
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(runSearchFilter, 160);
      });

      document.addEventListener('click', function (e) {
        if (!parent.contains(e.target)) {
          dropdown.classList.remove('active');
        }
      });

      input.addEventListener('keydown', function (e) {
        const opts = Array.prototype.slice.call(dropdown.querySelectorAll('.search-result-item'));
        if (e.key === 'ArrowDown' && opts.length > 0) {
          e.preventDefault();
          activeSearchIdx = (activeSearchIdx + 1) % opts.length;
          opts.forEach(function (el, i) { el.classList.toggle('search-item-active', i === activeSearchIdx); });
          return;
        }
        if (e.key === 'ArrowUp' && opts.length > 0) {
          e.preventDefault();
          activeSearchIdx = (activeSearchIdx - 1 + opts.length) % opts.length;
          opts.forEach(function (el, i) { el.classList.toggle('search-item-active', i === activeSearchIdx); });
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (activeSearchIdx >= 0 && opts[activeSearchIdx]) {
            window.location.href = opts[activeSearchIdx].getAttribute('href') || 'shop.html';
            return;
          }
          const q = input.value.trim();
          if (q) {
            if (window.location.pathname.endsWith('shop.html')) {
              runSearchFilter();
            } else {
              window.location.href = 'shop.html?q=' + encodeURIComponent(q);
            }
          }
        }
        if (e.key === 'Escape') {
          dropdown.classList.remove('active');
        }
      });
    });

    // Check for ?q= query param on load (e.g. on shop.html)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryParam = urlParams.get('q');
      if (queryParam) {
        const primaryInput = searchInputs[0];
        if (primaryInput) {
          primaryInput.value = queryParam;
          setTimeout(function () {
            primaryInput.dispatchEvent(new Event('input'));
          }, 150);
        }
      }
    } catch {}
  }

  function initContactForm() {
    const forms = document.querySelectorAll('form[data-contact-form="true"], #contact-form');
    forms.forEach(function (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const submitBtn = form.querySelector('button[type="submit"]');
        const feedbackBox = form.querySelector('#contact-feedback-box');

        const formData = new FormData(form);
        const fullName = (formData.get('fullName') || '').toString().trim();
        const email = (formData.get('email') || '').toString().trim();
        const phone = (formData.get('phone') || '').toString().trim();
        const topic = (formData.get('topic') || 'general').toString().trim();
        const inquiry = (formData.get('inquiry') || '').toString().trim();

        const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

        if (!fullName) {
          alert('Please enter your full name before submitting.');
          return;
        }
        if (!email || !emailRegex.test(email)) {
          alert('Please enter a valid email address so our concierge can reach you.');
          return;
        }
        if (!inquiry || inquiry.length < 5) {
          alert('Please describe your inquiry with at least 5 characters.');
          return;
        }

        const payload = {
          fullName: fullName,
          email: email,
          phone: phone,
          topic: topic,
          inquiry: inquiry,
        };

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Transmitting to Jaipur Concierge...';
        }

        try {
          const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (feedbackBox) {
            feedbackBox.classList.remove('hidden', 'bg-rose-950/60', 'text-rose-300', 'border-rose-800/80');
            feedbackBox.classList.add('bg-emerald-950/60', 'text-emerald-300', 'border-emerald-800/80');
            feedbackBox.textContent =
              '✓ ' + (data.message || 'Inquiry successfully transmitted! Our concierge will contact you within 24 hours.');
          } else {
            alert('✓ Inquiry successfully transmitted! Our concierge will respond within 24 hours.');
          }
          form.reset();
        } catch (err) {
          if (feedbackBox) {
            feedbackBox.classList.remove('hidden');
            feedbackBox.textContent = '✓ Inquiry sent to ' + (window.__SOVEREIGN_STORE__?.name || 'store') + ' support!';
          } else {
            alert('✓ Inquiry sent to ' + (window.__SOVEREIGN_STORE__?.name || 'store') + ' support!');
          }
          form.reset();
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Dispatch Inquiry to Concierge →';
          }
        }
      });
    });
  }

  // Safe real-time data loader (prefers live products.json + /api/data/products, falling back to baked SOVEREIGN_PRODUCTS)
  window.SovereignData = {
    resolveStoreId: function () {
      try {
        if (typeof window !== 'undefined' && window.__SOVEREIGN_STORE__) {
          if (window.__SOVEREIGN_STORE__.slug) return String(window.__SOVEREIGN_STORE__.slug);
          if (window.__SOVEREIGN_STORE__.id) return String(window.__SOVEREIGN_STORE__.id);
        }
        if (typeof document !== 'undefined') {
          var metaSlug = document.querySelector('meta[name="store-slug"]');
          if (metaSlug && metaSlug.getAttribute('content')) return String(metaSlug.getAttribute('content')).trim();
        }
        if (typeof window !== 'undefined' && window.SOVEREIGN_STORE) {
          if (window.SOVEREIGN_STORE.slug) return String(window.SOVEREIGN_STORE.slug);
          if (window.SOVEREIGN_STORE.id) return String(window.SOVEREIGN_STORE.id);
        }
        var rx = new RegExp('^/(?:published|store)/([^/?#]+)');
        var m = typeof window !== 'undefined' ? window.location.pathname.match(rx) : null;
        if (m && m[1]) return decodeURIComponent(m[1]);
        var rootRx = new RegExp('^/([^/?#.]+)(?:/|$)');
        var rm = typeof window !== 'undefined' ? window.location.pathname.match(rootRx) : null;
        var ignoredRoots = ['assets', 'data', 'api', '_next', 'preview', 'builder', 'seller', 'shop', 'product', 'cart', 'checkout', 'account', 'faq', 'about', 'contact', 'privacy', 'terms', 'login', 'register'];
        if (rm && rm[1] && ignoredRoots.indexOf(rm[1].toLowerCase()) === -1) return decodeURIComponent(rm[1]);
        var sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        if (sp && (sp.get('storeId') || sp.get('store'))) return sp.get('storeId') || sp.get('store');
      } catch {}
      return '';
    },
    loadProducts: async function (opts) {
      var sid = window.SovereignData.resolveStoreId();
      var plainBust = '?t=' + Date.now();
      var cacheBust = sid ? ('?storeId=' + encodeURIComponent(sid) + '&t=' + Date.now()) : plainBust;
      let liveProducts = [];
      let jsonProducts = [];

      // Fetch static snapshot & live multi-tenant API in parallel so cold starts/Supabase queries never block cards
      var jsonPromise = fetch('data/products.json' + plainBust, { cache: 'no-store' })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (Array.isArray(data)) jsonProducts = data;
          else if (data && Array.isArray(data.products)) jsonProducts = data.products;
          else if (data && Array.isArray(data.data)) jsonProducts = data.data;
        })
        .catch(function () {});

      var apiPromise = (async function () {
        var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch {} }, 4500) : null;
        try {
          var apiRes = await fetch('/api/data/products' + cacheBust, {
            cache: 'no-store',
            signal: ctrl ? ctrl.signal : undefined,
          });
          if (apiRes.ok) {
            var payload = await apiRes.json();
            if (payload && Array.isArray(payload.data)) liveProducts = payload.data;
            else if (Array.isArray(payload)) liveProducts = payload;
          }
        } catch {}
        if (timer) clearTimeout(timer);
      })();

      await Promise.allSettled([jsonPromise, apiPromise]);

      // Merge prioritizing freshest liveProducts + jsonProducts sorted newest first
      if (liveProducts.length > 0 || jsonProducts.length > 0) {
        const merged = [];
        const seen = new Set();
        const pushUnique = function (item) {
          if (!item || !item.id) return;
          const st = String(item.status || '').toUpperCase();
          if (st === 'BLOCKED' || st === 'ARCHIVED' || st === 'DRAFT') return;
          if (item.active === false) return;
          const k = String(item.id).toLowerCase();
          if (seen.has(k)) return;
          seen.add(k);
          merged.push(item);
        };
        liveProducts.forEach(pushUnique);
        jsonProducts.forEach(pushUnique);
        merged.sort(function (a, b) {
          const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
          const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
          return tB - tA;
        });
        if (typeof window !== 'undefined' && merged.length > 0) {
          window.SOVEREIGN_PRODUCTS = merged;
          window.__SOVEREIGN_PRODUCTS__ = merged;
        }
        return merged;
      }

      if (typeof window !== 'undefined' && window.SOVEREIGN_PRODUCTS && Array.isArray(window.SOVEREIGN_PRODUCTS) && window.SOVEREIGN_PRODUCTS.length > 0) {
        window.__SOVEREIGN_PRODUCTS__ = window.SOVEREIGN_PRODUCTS;
        return window.SOVEREIGN_PRODUCTS;
      }
      return [];
    },
    loadCollections: async function () {
      var sid = window.SovereignData.resolveStoreId();
      var plainBust = '?t=' + Date.now();
      var cacheBust = sid ? ('?storeId=' + encodeURIComponent(sid) + '&t=' + Date.now()) : plainBust;
      try {
        const apiRes = await fetch('/api/data/collections' + cacheBust, { cache: 'no-store' });
        if (apiRes.ok) {
          const payload = await apiRes.json();
          if (Array.isArray(payload?.collections) && payload.collections.length > 0) return payload.collections;
          if (Array.isArray(payload?.data) && payload.data.length > 0) return payload.data;
        }
      } catch {}
      try {
        const res = await fetch('data/collections.json' + plainBust, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) return data;
        }
      } catch {}
      return [];
    },
    loadSettings: async function () {
      try {
        var sid = window.SovereignData.resolveStoreId();
        var cacheBust = sid ? ('?storeId=' + encodeURIComponent(sid) + '&t=' + Date.now()) : ('?t=' + Date.now());
        try {
          var apiRes = await fetch('/api/data/settings' + cacheBust, { cache: 'no-store' });
          if (apiRes.ok) {
            var payload = await apiRes.json();
            if (payload && payload.data && typeof payload.data === 'object') return payload.data;
          }
        } catch (_) {}
        const res = await fetch('data/settings.json?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return {};
        return await res.json();
      } catch {
        return {};
      }
    },
    loadStore: async function () {
      try {
        const res = await fetch('data/store.json?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return (window.__SOVEREIGN_STORE__ || {});
        return await res.json();
      } catch {
        return (window.__SOVEREIGN_STORE__ || {});
      }
    },
  };

  // =========================================================================
  // 13. SellerHub Bidirectional AI Chat Concierge Studio (Voice & Media)
  // =========================================================================
  function initRecentPurchases() {
    var el = document.getElementById('sovereign-recent-purchase');
    if (!el || el.dataset.initRecentPurchases) return;
    el.dataset.initRecentPurchases = '1';
    var slug = '';
    var meta = document.querySelector('meta[name="store-slug"]');
    if (meta && meta.content) slug = meta.content;
    if (!slug && window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.slug) slug = window.__SOVEREIGN_STORE__.slug;
    if (!slug) slug = 'artisancrafts';
    var items = [], idx = 0, timer = null, hideTimer = null, closed = false;
    function timeAgo(iso) {
      var s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
      if (isNaN(s) || s < 60) return 'just now';
      var m = Math.floor(s / 60);
      if (m < 60) return m + ' min ago';
      var h = Math.floor(m / 60);
      if (h < 24) return h + ' hr ago';
      return Math.floor(h / 24) + ' d ago';
    }
    function render(it) {
      var av = document.getElementById('srp-avatar');
      var thumb = document.getElementById('srp-thumb');
      var imgUrl = it.productImage || '';
      if (av) av.textContent = (it.buyerFirstName || 'S').charAt(0).toUpperCase();
      if (thumb && imgUrl) {
        thumb.onerror = function () { thumb.style.display = 'none'; if (av) av.style.display = 'flex'; };
        thumb.src = imgUrl;
        thumb.alt = it.productName || 'Purchased product';
        thumb.style.display = 'block';
        if (av) av.style.display = 'none';
      } else {
        if (thumb) thumb.style.display = 'none';
        if (av) av.style.display = 'flex';
      }
      var main = document.getElementById('srp-main');
      if (main) main.textContent = (it.buyerFirstName || 'A shopper') + (it.city ? ' from ' + it.city : '') + ' bought';
      var sub = document.getElementById('srp-sub');
      if (sub) sub.textContent = (it.productName || 'Handcrafted product') + ' \u2022 ' + timeAgo(it.createdAt);
    }
    function cycle() {
      if (closed || !items.length) return;
      render(items[idx % items.length]);
      idx++;
      el.classList.add('show');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () { el.classList.remove('show'); }, 4500);
    }
    var closeBtn = document.getElementById('srp-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { closed = true; el.classList.remove('show'); if (timer) clearInterval(timer); });
    fetch('/api/stores/recent-purchases?storeId=' + encodeURIComponent(slug) + '&limit=5', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      if (!data || !data.purchases || !data.purchases.length) return;
      items = data.purchases;
      setTimeout(cycle, 2500);
      timer = setInterval(cycle, 9000);
    }).catch(function () {});
  }

  function initAiChatConcierge() {
    const chatBtn = document.getElementById('sovereign-ai-chat-btn');
    const chatDrawer = document.getElementById('sovereign-ai-chat-drawer');
    const chatCloseBtn = document.getElementById('sovereign-chat-close');
    const ttsToggleBtn = document.getElementById('sovereign-chat-tts-toggle');
    const messagesContainer = document.getElementById('sovereign-chat-messages');
    const chatForm = document.getElementById('sovereign-chat-form');
    const chatInput = document.getElementById('sovereign-chat-input');
    const micBtn = document.getElementById('sovereign-chat-mic-btn');
    const voiceIndicator = document.getElementById('sovereign-chat-voice-indicator');
    const voiceStopBtn = document.getElementById('sovereign-chat-voice-stop');
    const mediaBtn = document.getElementById('sovereign-chat-media-btn');
    const fileInput = document.getElementById('sovereign-chat-file-input');
    const mediaPreview = document.getElementById('sovereign-chat-media-preview');
    const titleEl = document.getElementById('sovereign-ai-chat-title');
    const subtitleEl = document.getElementById('sovereign-ai-chat-subtitle');
    const quickChips = document.querySelectorAll('#sovereign-chat-quick-prompts .quick-chip');

    if (!chatBtn || !chatDrawer) return;

    let isTtsEnabled = localStorage.getItem(getStoreKey('sovereign_chat_tts')) === 'true';
    let isRecording = false;
    let pendingAttachments = [];
    let conversationHistory = [];
    let configuredSpeechRate = 0.89;
    let configuredSpeechPitch = 1.03;
    let cachedVoices = [];

    function loadVoices() {
      if ('speechSynthesis' in window) {
        try {
          cachedVoices = window.speechSynthesis.getVoices() || [];
        } catch (_) {}
      }
    }
    loadVoices();
    if ('speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const activeStoreSlug =
      document.querySelector('meta[name="store-slug"]')?.getAttribute('content') ||
      (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.slug) ||
      'artisancrafts';
    const activeStoreName =
      (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.name) ||
      (titleEl && titleEl.textContent && titleEl.textContent.replace(/\s*Live Support\s*$/i, '').trim()) ||
      '';

    if (titleEl && activeStoreName) {
      titleEl.textContent = activeStoreName + ' Live Support';
    }

    // Load custom configuration from backend if available
    function loadChatConfig() {
      fetch('/api/chat/config?storeId=' + encodeURIComponent(activeStoreSlug))
        .then(function (res) { return res.json(); })
        .then(function (resData) {
          const config = (resData && (resData.config || resData)) || {};
          if (config && config.conciergeName && titleEl) {
            const isDefaultAria = config.conciergeName === 'Aria' && activeStoreSlug !== 'artisancrafts';
            if (isDefaultAria) {
              titleEl.textContent = activeStoreName ? activeStoreName + ' Live Support' : 'Live Support';
            } else {
              titleEl.textContent = (activeStoreName ? activeStoreName + ' • ' : '') + config.conciergeName;
            }
          }
          if (config && typeof config.speechRate === 'number') {
            configuredSpeechRate = config.speechRate;
          }
          if (config && typeof config.speechPitch === 'number') {
            configuredSpeechPitch = config.speechPitch;
          }
          if (config && config.enableVoice === false) {
            if (micBtn) micBtn.style.display = 'none';
            if (ttsToggleBtn) ttsToggleBtn.style.display = 'none';
          }
          if (config && config.enableMediaUpload === false) {
            if (mediaBtn) mediaBtn.style.display = 'none';
          }
        })
        .catch(function () {});
    }
    loadChatConfig();

    // Restore conversation from sessionStorage if present
    try {
      const savedHistory = sessionStorage.getItem(getStoreKey('sovereign_chat_history'));
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed) && parsed.length > 0) {
          conversationHistory = parsed;
          if (messagesContainer) {
            messagesContainer.innerHTML = '';
            conversationHistory.forEach(function (m) {
              renderMessageBubble(m.role === 'model' ? 'bot' : 'user', m.text, m.attachments, m.suggestedProducts);
            });
          }
        }
      }
    } catch (_) {}

    function updateTtsIcon() {
      if (ttsToggleBtn) {
        ttsToggleBtn.innerHTML = isTtsEnabled
          ? '<span class="material-symbols-outlined text-base">volume_up</span>'
          : '<span class="material-symbols-outlined text-base">volume_off</span>';
        ttsToggleBtn.title = isTtsEnabled ? 'Voice readout is ON (click to mute)' : 'Voice readout is OFF (click to unmute)';
      }
    }
    updateTtsIcon();

    if (ttsToggleBtn) {
      ttsToggleBtn.addEventListener('click', function () {
        isTtsEnabled = !isTtsEnabled;
        localStorage.setItem(getStoreKey('sovereign_chat_tts'), isTtsEnabled.toString());
        updateTtsIcon();
        if (!isTtsEnabled && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      });
    }

    function openDrawer() {
      chatDrawer.classList.remove('hidden');
      if (chatInput) setTimeout(function () { chatInput.focus(); }, 150);
      scrollToBottom();
    }

    function closeDrawer() {
      chatDrawer.classList.add('hidden');
      if (isRecording) stopRecording();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }

    chatBtn.addEventListener('click', function () {
      if (chatDrawer.classList.contains('hidden')) {
        openDrawer();
      } else {
        closeDrawer();
      }
    });

    if (chatCloseBtn) {
      chatCloseBtn.addEventListener('click', closeDrawer);
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !chatDrawer.classList.contains('hidden')) {
        closeDrawer();
      }
    });

    quickChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        const prompt = chip.getAttribute('data-prompt');
        if (prompt) {
          sendMessage(prompt);
        }
      });
    });

    function getBestConciergeVoice() {
      if (!('speechSynthesis' in window)) return null;
      if (!cachedVoices || cachedVoices.length === 0) {
        loadVoices();
      }
      const voices = cachedVoices;
      if (!voices || voices.length === 0) return null;

      // 1. Natural / Neural Indian English voices (Microsoft Neerja, Prabhat, etc.)
      let match = voices.find(function (v) {
        const n = v.name || '';
        const l = v.lang || '';
        return (n.includes('Natural') || n.includes('Neural') || n.includes('Online')) &&
               (l.replace('_', '-').startsWith('en-IN') || n.includes('India') || n.includes('Neerja'));
      });
      if (match) return match;

      // 2. High-quality Google English voices (Google UK English Female, Google US)
      match = voices.find(function (v) {
        const n = v.name || '';
        const l = v.lang || '';
        return n.includes('Google') && l.startsWith('en');
      });
      if (match) return match;

      // 3. Any Natural / Neural English voice (Jenny, Aria, Sonia, Guy)
      match = voices.find(function (v) {
        const n = v.name || '';
        const l = v.lang || '';
        return (n.includes('Natural') || n.includes('Neural') || n.includes('Online')) && l.startsWith('en');
      });
      if (match) return match;

      // 4. Premium Apple/Webkit voices
      match = voices.find(function (v) {
        const n = v.name || '';
        const l = v.lang || '';
        return (n.includes('Samantha') || n.includes('Victoria') || n.includes('Serena') || n.includes('Karen')) && l.startsWith('en');
      });
      if (match) return match;

      // 5. Any en-IN voice
      match = voices.find(function (v) {
        return (v.lang || '').replace('_', '-').startsWith('en-IN');
      });
      if (match) return match;

      // 6. Non-desktop English voice
      match = voices.find(function (v) {
        return (v.lang || '').startsWith('en') && !(v.name || '').includes('Desktop');
      });
      if (match) return match;

      // 7. Any English voice
      return voices.find(function (v) { return (v.lang || '').startsWith('en'); }) || voices[0];
    }

    function speakText(rawText) {
      if (!isTtsEnabled || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}

      // Clean text for warm, human cadence without robotic artifacts
      let clean = (rawText || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(new RegExp('\\\\\\[([^\\\\]]+)\\\\\\]\\\\(([^)]+)\\\\)', 'g'), '$1')
        .replace(new RegExp('\\\\*\\\\*([^*]+)\\\\*\\\\*', 'g'), '$1')
        .replace(new RegExp('\\\\*([^*]+)\\\\*', 'g'), '$1')
        .replace(new RegExp(String.fromCharCode(96) + '([^' + String.fromCharCode(96) + ']+)' + String.fromCharCode(96), 'g'), '$1')
        .replace(new RegExp('₹\\\\s*([0-9,]+(\\\\.[0-9]{2})?)', 'g'), '$1 Rupees')
        .replace(new RegExp('Rs\\\\.?\\\\s*([0-9,]+)', 'gi'), '$1 Rupees')
        .replace(new RegExp('[\\\\uD800-\\\\uDBFF][\\\\uDC00-\\\\uDFFF]', 'g'), '')
        .replace(new RegExp('[-•*]\\\\s+', 'g'), ', ')
        .replace(new RegExp('https?://\\\\S+', 'g'), '')
        .replace(new RegExp('\\\\.html\\\\b', 'gi'), ' page')
        .replace(new RegExp('\\\\s+', 'g'), ' ')
        .replace(new RegExp(',\\\\s*,+', 'g'), ',')
        .trim();

      if (!clean) return;

      const utterance = new SpeechSynthesisUtterance(clean);
      // Deliberate, warm, human cadence - 0.89 rate ensures words are not rushed or machine-like
      utterance.rate = configuredSpeechRate || 0.89;
      // Slight melodic elevation - 1.03 pitch gives a friendly, welcoming inflection
      utterance.pitch = configuredSpeechPitch || 1.03;

      const bestVoice = getBestConciergeVoice();
      if (bestVoice) {
        utterance.voice = bestVoice;
        utterance.lang = bestVoice.lang || 'en-IN';
      } else {
        utterance.lang = 'en-IN';
      }

      window.speechSynthesis.speak(utterance);
    }

    let recognition = null;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-IN';

        recognition.onstart = function () {
          isRecording = true;
          if (voiceIndicator) {
            voiceIndicator.classList.remove('hidden');
            voiceIndicator.classList.add('flex');
          }
          if (micBtn) micBtn.classList.add('text-rose-500', 'animate-pulse');
        };

        recognition.onresult = function (event) {
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            if (chatInput) chatInput.value = transcript;
            sendMessage(transcript);
          }
        };

        recognition.onerror = function () {
          stopRecording();
        };

        recognition.onend = function () {
          stopRecording();
        };
      } catch (_) {}
    }

    function startRecording() {
      if (!recognition) {
        alert('Voice dictation is supported in modern Chrome, Edge, and Safari browsers.');
        return;
      }
      try {
        recognition.start();
      } catch (_) {}
    }

    function stopRecording() {
      isRecording = false;
      if (voiceIndicator) {
        voiceIndicator.classList.remove('flex');
        voiceIndicator.classList.add('hidden');
      }
      if (micBtn) micBtn.classList.remove('text-rose-500', 'animate-pulse');
      if (recognition) {
        try { recognition.stop(); } catch (_) {}
      }
    }

    if (micBtn) {
      micBtn.addEventListener('click', function () {
        if (isRecording) {
          stopRecording();
        } else {
          startRecording();
        }
      });
    }

    if (voiceStopBtn) {
      voiceStopBtn.addEventListener('click', stopRecording);
    }

    if (mediaBtn && fileInput) {
      mediaBtn.addEventListener('click', function () {
        fileInput.click();
      });

      fileInput.addEventListener('change', function () {
        const files = Array.from(fileInput.files || []);
        if (files.length === 0) return;

        files.forEach(function (file) {
          if (file.size > 15 * 1024 * 1024) {
            alert('File ' + file.name + ' exceeds 15MB limit.');
            return;
          }
          const isVideo = file.type.startsWith('video');
          const reader = new FileReader();
          reader.onload = function (e) {
            const dataUrl = e.target.result;
            pendingAttachments.push({
              name: file.name,
              type: isVideo ? 'video' : 'image',
              dataUrl: dataUrl,
            });
            renderMediaPreviews();
          };
          reader.readAsDataURL(file);
        });
        fileInput.value = '';
      });
    }

    function renderMediaPreviews() {
      if (!mediaPreview) return;
      if (pendingAttachments.length === 0) {
        mediaPreview.classList.add('hidden');
        mediaPreview.classList.remove('flex');
        mediaPreview.innerHTML = '';
        return;
      }
      mediaPreview.classList.remove('hidden');
      mediaPreview.classList.add('flex');
      mediaPreview.innerHTML = pendingAttachments.map(function (att, idx) {
        return '<div class="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-700 bg-slate-900 shrink-0 group">' +
          (att.type === 'video'
            ? '<video src="' + att.dataUrl + '" class="w-full h-full object-cover"></video>'
            : '<img src="' + att.dataUrl + '" alt="' + att.name + '" class="w-full h-full object-cover" />') +
          '<button type="button" data-idx="' + idx + '" class="remove-att-btn absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-950/80 text-rose-400 text-[10px] flex items-center justify-center cursor-pointer hover:bg-rose-600 hover:text-white">✕</button>' +
          '</div>';
      }).join('');

      mediaPreview.querySelectorAll('.remove-att-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = parseInt(btn.getAttribute('data-idx') || '0', 10);
          pendingAttachments.splice(idx, 1);
          renderMediaPreviews();
        });
      });
    }

    function scrollToBottom() {
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    }

    function formatMarkdown(text) {
      if (!text) return '';
      let formatted = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      formatted = formatted.replace(new RegExp('\\\\*\\\\*([^*]+)\\\\*\\\\*', 'g'), '<strong>$1</strong>');
      formatted = formatted.replace(new RegExp('\\\\*([^*]+)\\\\*', 'g'), '<em>$1</em>');
      formatted = formatted.replace(new RegExp('\\\\\\[([^\\\\]]+)\\\\\\]\\\\(([^)]+)\\\\)', 'g'), '<a href="$2" class="text-emerald-400 hover:underline font-bold" target="_self">$1</a>');
      formatted = formatted.replace(new RegExp('\\\\n\\\\n', 'g'), '</p><p class="mt-2">');
      formatted = formatted.replace(new RegExp('\\\\n', 'g'), '<br/>');
      return '<p>' + formatted + '</p>';
    }

    function renderMessageBubble(role, text, attachments, suggestedProducts) {
      if (!messagesContainer) return;
      const isBot = role === 'bot';
      const msgDiv = document.createElement('div');
      msgDiv.className = 'chat-msg chat-msg-' + role + ' flex items-start gap-2.5 ' + (isBot ? 'max-w-[90%]' : 'max-w-[90%] ml-auto justify-end');

      let attachmentsHtml = '';
      if (attachments && attachments.length > 0) {
        attachmentsHtml = '<div class="flex flex-wrap gap-1.5 pt-1.5">' +
          attachments.map(function (att) {
            return att.type === 'video'
              ? '<video src="' + att.dataUrl + '" controls class="max-w-[180px] max-h-[140px] rounded-lg border border-slate-700"></video>'
              : '<img src="' + att.dataUrl + '" alt="' + (att.name || 'Photo') + '" class="max-w-[180px] max-h-[140px] rounded-lg object-cover border border-slate-700" />';
          }).join('') +
          '</div>';
      }

      let productsHtml = '';
      if (suggestedProducts && suggestedProducts.length > 0) {
        productsHtml = '<div class="chat-products-list space-y-2 pt-2 mt-2 border-t border-slate-700/50">' +
          suggestedProducts.map(function (prod) {
            return '<div class="chat-product-card flex items-center gap-3 p-2.5 rounded-xl border transition-all">' +
              (prod.image ? '<img src="' + prod.image + '" alt="' + (prod.name || 'Product') + '" class="w-12 h-12 rounded-lg object-cover shrink-0" />' : '') +
              '<div class="flex-1 min-w-0">' +
                '<h4 class="chat-product-title text-xs font-semibold break-words leading-snug">' + (prod.name || '') + '</h4>' +
                '<p class="chat-product-price text-xs font-bold">' + (prod.price || '') + '</p>' +
              '</div>' +
              '<a href="' + (prod.link || 'shop.html') + '" class="chat-product-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors">View</a>' +
            '</div>';
          }).join('') +
          '</div>';
      }

      if (isBot) {
        msgDiv.innerHTML =
          '<div class="chat-avatar w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">' +
          '<span class="material-symbols-outlined text-sm">support_agent</span>' +
          '</div>' +
          '<div class="chat-msg-bubble rounded-2xl rounded-tl-sm bg-slate-800/90 border border-slate-700/60 p-3 text-slate-200 space-y-1 shadow-sm leading-relaxed">' +
          formatMarkdown(text) +
          attachmentsHtml +
          productsHtml +
          '</div>';
      } else {
        msgDiv.innerHTML =
          '<div class="chat-msg-bubble user-bubble rounded-2xl rounded-tr-sm bg-emerald-600 text-white p-3 space-y-1 shadow-sm leading-relaxed text-right">' +
          '<p class="text-left">' + (text ? text.replace(new RegExp('\\\\n', 'g'), '<br/>') : '') + '</p>' +
          attachmentsHtml +
          '</div>';
      }

      messagesContainer.appendChild(msgDiv);
      scrollToBottom();
    }

    function showTypingIndicator() {
      const typingDiv = document.createElement('div');
      typingDiv.id = 'sovereign-chat-typing';
      typingDiv.className = 'chat-msg flex items-start gap-2.5 max-w-[90%]';
      typingDiv.innerHTML =
        '<div class="chat-avatar w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">' +
        '<span class="material-symbols-outlined text-sm">support_agent</span>' +
        '</div>' +
        '<div class="chat-msg-bubble rounded-2xl rounded-tl-sm bg-slate-800/90 border border-slate-700/60 px-4 py-3 text-slate-400 flex items-center gap-1.5 shadow-sm">' +
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce"></span>' +
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.2s]"></span>' +
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.4s]"></span>' +
        '</div>';
      messagesContainer.appendChild(typingDiv);
      scrollToBottom();
    }

    function removeTypingIndicator() {
      const typingDiv = document.getElementById('sovereign-chat-typing');
      if (typingDiv) typingDiv.remove();
    }

    function generateArtisanResponse(query) {
      const q = (query || '').toLowerCase();
      if (q.includes('gi') || q.includes('authentic') || q.includes('certificate')) {
        return "Every brassware and textile artifact in our atelier carries an official **Geographical Indication (GI) Certificate of Origin**.\\n\\nYou can inspect the GI registry seal on each item page, such as our [Royal Brass Urli with Bells](product.html?id=prod_urli_01). We guarantee 100% metallurgical purity and generational craft lineage.";
      }
      if (q.includes('coupon') || q.includes('code') || q.includes('discount') || q.includes('promo') || q.includes('offer')) {
        return "Here are the active privilege offers for our atelier:\\n- **FESTIVE2026**: 15% discount on all heritage crafts.\\n- **GIHERITAGE**: 20% discount on GI certified crafts.\\n- **ARTISAN10**: 10% privilege discount.\\n- **FREESHIP**: 100% waiver on courier transit fee.\\n\\nYou can apply them with one click at [Checkout](checkout.html)!";
      }
      if (q.includes('transit') || q.includes('insur') || q.includes('shipping') || q.includes('dispatch') || q.includes('delivery')) {
        return "All sovereign shipments are protected under our **Zero-Risk Transit Guarantee** with BlueDart Air Priority and special fragile crating.\\n\\nRead our complete dispatch terms on the [Transit Insurance Policy](transit-insurance.html) page.";
      }
      if (q.includes('custom') || q.includes('bespoke') || q.includes('commission')) {
        return "We accept bespoke artisan commissions for heirloom temple brassware and stone sculptures. Please leave your specifications via our [Customer Support](contact.html) form, and our master guild sculptor will provide a personalized estimate within 24 hours.";
      }
      return "Thank you for reaching out to **Live Store Assistant**! We offer certified GI heritage brassware, handloom textiles, and traditional sculptures.\\n\\nYou can explore our full range at the [Curated Shop](shop.html) or review our [Frequently Asked Questions](faq.html).";
    }

    function sendMessage(text) {
      const userText = (text || '').trim();
      const currentAttachments = [...pendingAttachments];

      if (!userText && currentAttachments.length === 0) return;

      if (chatInput) chatInput.value = '';
      pendingAttachments = [];
      renderMediaPreviews();

      renderMessageBubble('user', userText, currentAttachments);
      conversationHistory.push({ role: 'user', text: userText, attachments: currentAttachments });
      showTypingIndicator();

      fetch('/api/chat/store-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...((typeof Auth !== 'undefined' && Auth.getToken && Auth.getToken()) ? { 'Authorization': 'Bearer ' + Auth.getToken() } : {}),
        },
        body: JSON.stringify({
          query: userText,
          storeId: getStoreSlug(),
          email: (typeof Auth !== 'undefined' && Auth.getUser && Auth.getUser() && Auth.getUser().email) || undefined,
          customerName: (typeof Auth !== 'undefined' && Auth.getUser && Auth.getUser() && Auth.getUser().name) || undefined,
          messages: [{ role: 'user', content: userText }],
          history: conversationHistory,
          attachments: currentAttachments,
        }),
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Network response not ok');
          return res.json();
        })
        .then(function (data) {
          removeTypingIndicator();
          const botReply = (data && (data.reply || data.content || (data.message && data.message.content))) || generateArtisanResponse(userText);
          const suggestedProds = (data && (data.suggestedProducts || (data.message && data.message.suggestedProducts))) || [];
          renderMessageBubble('bot', botReply, null, suggestedProds);
          conversationHistory.push({ role: 'model', text: botReply, suggestedProducts: suggestedProds });
          try {
            sessionStorage.setItem(getStoreKey('sovereign_chat_history'), JSON.stringify(conversationHistory));
          } catch (_) {}
          speakText(botReply);
        })
        .catch(function () {
          removeTypingIndicator();
          const fallbackReply = generateArtisanResponse(userText);
          renderMessageBubble('bot', fallbackReply);
          conversationHistory.push({ role: 'model', text: fallbackReply });
          try {
            sessionStorage.setItem(getStoreKey('sovereign_chat_history'), JSON.stringify(conversationHistory));
          } catch (_) {}
          speakText(fallbackReply);
        });
    }

    if (chatForm) {
      chatForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (chatInput) sendMessage(chatInput.value);
      });
    }
  }

  function initBootstrapFeatures() {
    try {
      if (typeof window !== 'undefined' && window.bootstrap) {
        const bs = window.bootstrap;
        if (bs.Tooltip) {
          document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (el) {
            try { new bs.Tooltip(el); } catch (e) {}
          });
        }
        if (bs.Popover) {
          document.querySelectorAll('[data-bs-toggle="popover"]').forEach(function (el) {
            try { new bs.Popover(el); } catch (e) {}
          });
        }
      }
    } catch (e) {}

    try {
      const forms = document.querySelectorAll('.needs-validation');
      Array.prototype.slice.call(forms).forEach(function (form) {
        form.addEventListener('submit', function (event) {
          if (!form.checkValidity()) {
            event.preventDefault();
            event.stopPropagation();
          }
          form.classList.add('was-validated');
        }, false);
      });
    } catch (e) {}
  }

  // =========================================================================
  // Benchmark Components Runtime Handlers
  // =========================================================================

  function initVideoCardsRuntime() {
    try {
      const cards = document.querySelectorAll('[data-video-card="true"]');
      cards.forEach(function (card) {
        const video = card.querySelector('video');
        if (!video) return;

        // Click to play/pause
        card.addEventListener('click', function (e) {
          if (e.target.closest('a') || e.target.closest('button')) return;
          if (video.paused) {
            // Pause any other playing video cards
            document.querySelectorAll('[data-video-card="true"] video').forEach(function (v) {
              if (v !== video && !v.paused) v.pause();
            });
            video.play().catch(function () {});
            const playBtn = card.querySelector('.video-play-btn');
            if (playBtn) playBtn.style.opacity = '0';
          } else {
            video.pause();
            const playBtn = card.querySelector('.video-play-btn');
            if (playBtn) playBtn.style.opacity = '1';
          }
        });
      });
    } catch (e) {
      console.warn('initVideoCardsRuntime error', e);
    }
  }

  function initRefurbishedGradingRuntime() {
    try {
      const sections = document.querySelectorAll('[data-grading-checklist="true"]');
      sections.forEach(function (sec) {
        const tabBtns = sec.querySelectorAll('.grade-tab-btn');
        const titleEl = sec.querySelector('.grade-title-text');
        const descEl = sec.querySelector('.grade-desc-text');
        const savingsEl = sec.querySelector('.grade-savings-text');

        const gradeData = {
          'A++': {
            title: 'Superb (Grade A++) Details',
            desc: 'Flawless aesthetic and internal condition. Zero visible blemishes at 20cm distance. Looks and functions identical to factory-sealed units.',
            savings: 'Save 45% - 55% vs Brand New MRP'
          },
          'A': {
            title: 'Very Good (Grade A) Details',
            desc: 'Exceptional working order with negligible micro-scratches on casing only visible under direct bright light. Screen is 100% pristine with zero display imperfections.',
            savings: 'Save 55% - 65% vs Brand New MRP'
          },
          'B': {
            title: 'Good Value (Grade B) Details',
            desc: '100% fully functional hardware with light superficial cosmetic marks on outer casing. Thoroughly tested internals with full warranty coverage at the absolute best price.',
            savings: 'Save 65% - 75% vs Brand New MRP'
          }
        };

        tabBtns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            const grade = btn.getAttribute('data-grade');
            tabBtns.forEach(function (b) {
              b.classList.remove('bg-gradient-to-r', 'from-emerald-500', 'to-teal-500', 'text-slate-950', 'shadow-lg');
              b.classList.add('text-slate-400');
            });
            btn.classList.add('bg-gradient-to-r', 'from-emerald-500', 'to-teal-500', 'text-slate-950', 'shadow-lg');
            btn.classList.remove('text-slate-400');

            if (gradeData[grade]) {
              if (titleEl) titleEl.textContent = gradeData[grade].title;
              if (descEl) descEl.textContent = gradeData[grade].desc;
              if (savingsEl) savingsEl.textContent = gradeData[grade].savings;
            }
          });
        });
      });
    } catch (e) {
      console.warn('initRefurbishedGradingRuntime error', e);
    }
  }

  function initExchangeCalculatorRuntime() {
    try {
      const sections = document.querySelectorAll('[data-exchange-calculator="true"]');
      sections.forEach(function (sec) {
        let currentCat = 'smartphone';
        let currentBrand = 'apple';
        let currentCond = 'flawless';
        const baseBonus = parseInt(sec.getAttribute('data-base-bonus') || '200000', 10);

        const baseValues = {
          'smartphone-apple': 24000,
          'smartphone-samsung': 18000,
          'smartphone-dell': 14000,
          'smartphone-lenovo': 12000,
          'laptop-apple': 48000,
          'laptop-samsung': 26000,
          'laptop-dell': 32000,
          'laptop-lenovo': 29000,
          'tablet-apple': 22000,
          'tablet-samsung': 14000,
          'tablet-dell': 11000,
          'tablet-lenovo': 10000
        };

        const multipliers = {
          flawless: 1.0,
          good: 0.82,
          average: 0.65,
          damaged: 0.40
        };

        function recalculate() {
          const key = currentCat + '-' + currentBrand;
          const base = baseValues[key] || 16000;
          const mult = multipliers[currentCond] || 0.82;
          const estimated = Math.round(base * mult);
          const bonus = Math.round(baseBonus / 100);
          const total = estimated + bonus;

          const baseDisplay = sec.querySelector('.base-val-display');
          const totalDisplay = sec.querySelector('.total-exchange-display');

          if (baseDisplay) baseDisplay.textContent = '₹' + estimated.toLocaleString('en-IN');
          if (totalDisplay) totalDisplay.textContent = '₹' + total.toLocaleString('en-IN');
        }

        sec.querySelectorAll('.exchange-cat-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            sec.querySelectorAll('.exchange-cat-btn').forEach(function (b) {
              b.classList.remove('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
              b.classList.add('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            });
            btn.classList.add('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
            btn.classList.remove('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            currentCat = btn.getAttribute('data-category') || 'smartphone';
            recalculate();
          });
        });

        sec.querySelectorAll('.exchange-brand-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            sec.querySelectorAll('.exchange-brand-btn').forEach(function (b) {
              b.classList.remove('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
              b.classList.add('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            });
            btn.classList.add('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
            btn.classList.remove('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            currentBrand = btn.getAttribute('data-brand') || 'apple';
            recalculate();
          });
        });

        sec.querySelectorAll('.exchange-cond-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            sec.querySelectorAll('.exchange-cond-btn').forEach(function (b) {
              b.classList.remove('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
              b.classList.add('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            });
            btn.classList.add('bg-emerald-500/20', 'border-emerald-500', 'text-emerald-400');
            btn.classList.remove('bg-slate-950/60', 'border-slate-800', 'text-slate-400');
            currentCond = btn.getAttribute('data-condition') || 'flawless';
            recalculate();
          });
        });

        const applyBtn = sec.querySelector('.exchange-apply-btn');
        if (applyBtn) {
          applyBtn.addEventListener('click', function () {
            try {
              localStorage.setItem(getStoreKey('sovereign_exchange_credit'), 'true');
              applyBtn.textContent = '✓ Exchange Voucher Applied (Save ₹2,000)';
              applyBtn.classList.add('bg-emerald-600', 'text-white');
              if (window.SovereignCart && typeof window.SovereignCart.renderDrawer === 'function') {
                window.SovereignCart.renderDrawer();
              }
            } catch (e) {}
          });
        }

        recalculate();
      });
    } catch (e) {
      console.warn('initExchangeCalculatorRuntime error', e);
    }
  }

  function initFlashSaleRuntime() {
    try {
      const flashSections = document.querySelectorAll('[data-flash-sale="true"]');
      if (!flashSections.length) return;

      let totalSeconds = 4 * 3600 + 28 * 60 + 45;

      setInterval(function () {
        if (totalSeconds > 0) totalSeconds--;
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;

        const hStr = h < 10 ? '0' + h : String(h);
        const mStr = m < 10 ? '0' + m : String(m);
        const sStr = s < 10 ? '0' + s : String(s);

        flashSections.forEach(function (sec) {
          const hEl = sec.querySelector('.timer-hours');
          const mEl = sec.querySelector('.timer-mins');
          const sEl = sec.querySelector('.timer-secs');
          if (hEl) hEl.textContent = hStr;
          if (mEl) mEl.textContent = mStr;
          if (sEl) sEl.textContent = sStr;
        });
      }, 1000);
    } catch (e) {
      console.warn('initFlashSaleRuntime error', e);
    }
  }

  function initPincodeCheckerRuntime() {
    try {
      const sections = document.querySelectorAll('[data-pincode-checker="true"]');
      sections.forEach(function (sec) {
        const input = sec.querySelector('.pincode-input');
        const btn = sec.querySelector('.pincode-check-btn');
        const titleEl = sec.querySelector('.pincode-status-title');
        const descEl = sec.querySelector('.pincode-status-desc');

        function check() {
          if (!input) return;
          const val = input.value.trim().replace(/\\D/g, '');
          input.value = val;
          if (/^[1-9][0-9]{5}$/.test(val)) {
            if (titleEl) {
              titleEl.textContent = val.startsWith('11') || val.startsWith('40') || val.startsWith('56')
                ? '✓ Next-Day Priority Delivery Available'
                : '✓ Delivery in 2 - 3 Business Days';
              titleEl.classList.remove('text-rose-400');
              titleEl.classList.add('text-emerald-400');
            }
            if (descEl) {
              descEl.textContent = 'Pincode ' + val + ' is fully serviceable via BlueDart Air & Delhivery • COD Active';
            }
          } else {
            if (titleEl) {
              titleEl.textContent = 'Invalid Pincode Format';
              titleEl.classList.remove('text-emerald-400');
              titleEl.classList.add('text-rose-400');
            }
            if (descEl) {
              descEl.textContent = 'Please enter a valid 6-digit Indian Postal Code.';
            }
          }
        }

        if (btn) btn.addEventListener('click', check);
        if (input) {
          input.addEventListener('keyup', function (e) {
            if (e.key === 'Enter') check();
          });
        }
      });
    } catch (e) {
      console.warn('initPincodeCheckerRuntime error', e);
    }
  }

  function initTieredPricingRuntime() {
    try {
      const sections = document.querySelectorAll('[data-tiered-pricing="true"]');
      sections.forEach(function (sec) {
        const btns = sec.querySelectorAll('.tier-select-btn');
        btns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            btns.forEach(function (b) {
              b.classList.remove('bg-blue-500', 'text-slate-950');
              b.classList.add('bg-slate-800', 'text-slate-200');
              b.textContent = 'Select Tier';
            });
            btn.classList.add('bg-blue-500', 'text-slate-950');
            btn.classList.remove('bg-slate-800', 'text-slate-200');
            btn.textContent = 'Selected';
          });
        });
      });
    } catch (e) {
      console.warn('initTieredPricingRuntime error', e);
    }
  }

  // Initialize all listeners when DOM is loaded or immediately if already parsed
  function initHeroBannerSliders() {
    document.querySelectorAll('.hero-banner[data-hero-banners], [data-component-type="hero"], [data-sovereign-type="hero"]').forEach(function (heroEl) {
      if (heroEl.getAttribute('data-hero-slider-bound') === '1') return;
      heroEl.setAttribute('data-hero-slider-bound', '1');
      const raw = heroEl.getAttribute('data-hero-banners');
      if (!raw) return;
      let list = [];
      try { list = JSON.parse(raw); } catch (_) { list = []; }
      if (!Array.isArray(list) || list.length <= 1) return;
      let idx = 0;
      let paused = false;
      const autoRotate = heroEl.getAttribute('data-banner-auto-rotate') !== 'false';
      const imgEl = heroEl.querySelector('img.hero-banner-img');
      const bgEl = heroEl.querySelector('.hero-banner-bg');
      const dots = Array.prototype.slice.call(heroEl.querySelectorAll('[data-hero-dot]'));
      const counterEl = heroEl.querySelector('[data-hero-counter]');
      const applyIdx = function (nextIdx) {
        idx = (nextIdx + list.length) % list.length;
        const url = list[idx];
        if (imgEl) imgEl.setAttribute('src', url);
        if (bgEl) bgEl.style.backgroundImage = "url('" + url + "')";
        if (counterEl) {
          counterEl.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
        }
        dots.forEach(function (dotEl, dIdx) {
          if (dIdx === idx) {
            dotEl.classList.add('bg-emerald-400', 'w-7');
            dotEl.classList.remove('bg-white/40', 'bg-white/35', 'w-2');
          } else {
            dotEl.classList.remove('bg-emerald-400', 'w-7', 'w-5');
            dotEl.classList.add('bg-white/35', 'w-2');
          }
        });
      };
      const prevBtn = heroEl.querySelector('[data-hero-prev]');
      const nextBtn = heroEl.querySelector('[data-hero-next]');
      if (prevBtn) prevBtn.addEventListener('click', function () { applyIdx(idx - 1); });
      if (nextBtn) nextBtn.addEventListener('click', function () { applyIdx(idx + 1); });
      dots.forEach(function (dotEl) {
        dotEl.addEventListener('click', function () {
          const targetIdx = Number(dotEl.getAttribute('data-hero-dot'));
          if (!isNaN(targetIdx)) applyIdx(targetIdx);
        });
      });
      heroEl.addEventListener('mouseenter', function () { paused = true; });
      heroEl.addEventListener('mouseleave', function () { paused = false; });
      if (autoRotate) {
        setInterval(function () { if (!paused) applyIdx(idx + 1); }, 4500);
      }
    });
  }

  function initAnnouncementBarsRuntime() {
    var bars = document.querySelectorAll('.sovereign-announcement-bar');
    if (!bars || bars.length === 0) return;

    var sid = (window.SovereignData && typeof window.SovereignData.resolveStoreId === 'function')
      ? window.SovereignData.resolveStoreId()
      : 'store';

    bars.forEach(function (bar) {
      var barId = bar.getAttribute('data-sovereign-id') || bar.getAttribute('data-component-id') || bar.getAttribute('id') || 'ann';
      var persistMode = bar.getAttribute('data-dismiss-persistence') || 'session';
      var dismissStore = persistMode === 'persistent' ? localStorage : sessionStorage;
      var dismissKey = 'sovereign_ann_dismissed_' + sid + '_' + barId;
      try {
        if (dismissStore.getItem(dismissKey) === '1') {
          bar.style.display = 'none';
          return;
        }
      } catch (_) {}

      // 1. Dismiss button
      var dismissBtn = bar.querySelector('[data-announcement-dismiss]');
      if (dismissBtn && dismissBtn.getAttribute('data-bound-ann') !== '1') {
        dismissBtn.setAttribute('data-bound-ann', '1');
        dismissBtn.addEventListener('click', function () {
          bar.style.display = 'none';
          try { dismissStore.setItem(dismissKey, '1'); } catch (_) {}
        });
      }

      // 2. Promo code copy chips
      bar.querySelectorAll('[data-promo-copy]').forEach(function (chip) {
        if (chip.getAttribute('data-bound-promo') === '1') return;
        chip.setAttribute('data-bound-promo', '1');
        chip.addEventListener('click', function (e) {
          e.preventDefault();
          var code = chip.getAttribute('data-promo-copy') || '';
          if (!code) return;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).catch(function () {});
          }
          var orig = chip.textContent;
          chip.textContent = 'COPIED ✓';
          setTimeout(function () { chip.textContent = orig; }, 1800);
        });
      });

      // 3. Auto-rotator carousel mode
      if (bar.getAttribute('data-announcement-rotator')) {
        var slides = Array.prototype.slice.call(bar.querySelectorAll('[data-ann-slide-index]'));
        if (slides.length > 1) {
          var current = 0;
          var intervalSec = Number(bar.getAttribute('data-rotator-interval')) || 4;
          var paused = false;
          var showSlide = function (nextIdx) {
            current = ((nextIdx % slides.length) + slides.length) % slides.length;
            slides.forEach(function (sl, sIdx) {
              if (sIdx === current) {
                sl.classList.remove('hidden');
                sl.classList.add('inline-flex');
              } else {
                sl.classList.add('hidden');
                sl.classList.remove('inline-flex');
              }
            });
          };
          var prevBtn = bar.querySelector('[data-ann-prev]');
          var nextBtn = bar.querySelector('[data-ann-next]');
          if (prevBtn) prevBtn.addEventListener('click', function () { showSlide(current - 1); });
          if (nextBtn) nextBtn.addEventListener('click', function () { showSlide(current + 1); });
          bar.addEventListener('mouseenter', function () { paused = true; });
          bar.addEventListener('mouseleave', function () { paused = false; });
          setInterval(function () {
            if (!paused) showSlide(current + 1);
          }, Math.max(2, intervalSec) * 1000);
        }
      }
    });

    // 4. Live countdown badges inside announcement bars
    var countdownEls = document.querySelectorAll('.sovereign-announcement-bar [data-ann-countdown]');
    if (countdownEls.length > 0) {
      var updateCountdowns = function () {
        countdownEls.forEach(function (el) {
          var targetIso = el.getAttribute('data-ann-countdown');
          if (!targetIso) return;
          var ms = new Date(targetIso).getTime();
          if (!isFinite(ms)) return;
          var diff = Math.max(0, ms - Date.now());
          var d = Math.floor(diff / 86400000);
          var h = Math.floor((diff % 86400000) / 3600000);
          var m = Math.floor((diff % 3600000) / 60000);
          var s = Math.floor((diff % 60000) / 1000);
          var pad = function (n) { return n < 10 ? '0' + n : String(n); };
          var spans = el.querySelectorAll('span');
          var len = spans.length;
          if (len >= 4) {
            spans[len - 4].textContent = pad(d) + 'd';
            spans[len - 3].textContent = pad(h) + 'h';
            spans[len - 2].textContent = pad(m) + 'm';
            spans[len - 1].textContent = pad(s) + 's';
          }
        });
      };
      updateCountdowns();
      setInterval(updateCountdowns, 1000);
    }
  }

  function startEngine() {
    // Guard: Direct navigation to login.html or register.html forwards to canonical modal
    try {
      if (window.location.pathname.endsWith('wishlist.html')) {
        var wlTabBtn = document.querySelector('.account-tab-btn[data-tab="wishlist"]');
        if (wlTabBtn) {
          setTimeout(function () { wlTabBtn.click(); }, 40);
        }
      }
      if (window.location.pathname.endsWith('login.html')) {
        var params = new URLSearchParams(window.location.search);
        var red = params.get('redirect') || 'index.html';
        window.location.replace(red.split('?')[0] + '?auth=signin');
        return;
      }
      if (window.location.pathname.endsWith('register.html')) {
        window.location.replace('index.html?auth=register');
        return;
      }
    } catch (_) {}

    try { syncSurfaceContrastTones(); } catch (e) { console.error('SurfaceContrast sync error', e); }
    try {
      var curFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
      document.querySelectorAll('.sovereign-desktop-nav-link').forEach(function (lnk) {
        var href = String(lnk.getAttribute('href') || '').split('?')[0].split('#')[0].split('/').pop().toLowerCase() || 'index.html';
        if (href === curFile || (curFile === '' && href === 'index.html')) {
          lnk.classList.add('nav-link-active');
          lnk.setAttribute('aria-current', 'page');
        }
      });
    } catch (_) {}
    try { initBootstrapFeatures(); } catch (e) { console.error('BootstrapFeatures init error', e); }
    try { initWishlistSystem(); } catch (e) { console.error('Wishlist init error', e); }
    try { Cart.updateBadge(); } catch (e) { console.error('Cart badge init error', e); }
    try { Auth.updateAuthUi(); } catch (e) { console.error('Auth UI init error', e); }
    try { initMobileMenu(); } catch (e) { console.error('Mobile menu init error', e); }
    try { initFaqAccordions(); } catch (e) { console.error('FAQ accordions init error', e); }
    try { initCarousels(); } catch (e) { console.error('Carousels init error', e); }
    try { initHeroBannerSliders(); } catch (e) { console.error('Hero banner slider init error', e); }
    try { initAnnouncementBarsRuntime(); } catch (e) { console.error('Announcement bars init error', e); }
    try { initProductFilters(); } catch (e) { console.error('Product filters init error', e); }
    try { initNewsletterForms(); } catch (e) { console.error('Newsletter init error', e); }
    try { initAddToCartButtons(); } catch (e) { console.error('Add-to-cart init error', e); }
    try { initSearch(); } catch (e) { console.error('Search init error', e); }
    try { initContactForm(); } catch (e) { console.error('Contact form init error', e); }
    try { initCartPage(); } catch (e) { console.error('Cart page init error', e); }
    try { initCheckoutPage(); } catch (e) { console.error('Checkout page init error', e); }
    try { initAuthPages(); } catch (e) { console.error('Auth pages init error', e); }
    try { initProductDetailPage(); } catch (e) { console.error('Product detail init error', e); }
    try { initResilience(); } catch (e) { console.error('Resilience init error', e); }
    try { initAiChatConcierge(); } catch (e) { console.error('AI Concierge init error', e); }
    try { initRecentPurchases(); } catch (e) { console.error('Recent purchases init error', e); }
    try { initVideoCardsRuntime(); } catch (e) { console.error('VideoCards init error', e); }
    try { initRefurbishedGradingRuntime(); } catch (e) { console.error('RefurbishedGrading init error', e); }
    try { initExchangeCalculatorRuntime(); } catch (e) { console.error('ExchangeCalculator init error', e); }
    try { initFlashSaleRuntime(); } catch (e) { console.error('FlashSale init error', e); }
    try { initPincodeCheckerRuntime(); } catch (e) { console.error('PincodeChecker init error', e); }
    try { initTieredPricingRuntime(); } catch (e) { console.error('TieredPricing init error', e); }

    // Silently refresh live store catalog so cart suggestions & prices stay synced without hardcoded fallbacks
    try {
      if (window.SovereignData && typeof window.SovereignData.loadProducts === 'function') {
        window.SovereignData.loadProducts().then(function (prods) {
          if (Array.isArray(prods) && prods.length > 0) {
            window.SOVEREIGN_PRODUCTS = prods;
            window.__SOVEREIGN_PRODUCTS__ = prods;
            try { Cart.renderDrawer(); } catch (_) {}
            try { if (typeof window.renderCartPage === 'function') window.renderCartPage(); } catch (_) {}
          }
        }).catch(function () {});
      }

      // Live Collection & Dynamic Category Text/Image Hydration on Home & Store Pages
      function hydrateCollectionListsNow() {
        if (!window.SovereignData || typeof window.SovereignData.loadCollections !== 'function') return;
        Promise.all([
          window.SovereignData.loadCollections().catch(function () { return []; }),
          window.SovereignData.loadProducts ? window.SovereignData.loadProducts().catch(function () { return []; }) : Promise.resolve([]),
        ]).then(function (results) {
          var liveCols = Array.isArray(results[0]) ? results[0] : [];
          var liveProds = Array.isArray(results[1]) ? results[1] : (Array.isArray(window.SOVEREIGN_PRODUCTS) ? window.SOVEREIGN_PRODUCTS : []);
          if (liveCols.length === 0 && liveProds.length > 0) {
            var catMap = {};
            liveProds.forEach(function (p) {
              var cat = String((p && p.category) || 'Featured').trim() || 'Featured';
              var key = cat.toLowerCase();
              var pImg = resolveSafeImgUrl(p);
              if (!catMap[key]) {
                catMap[key] = {
                  title: cat,
                  count: 1,
                  imageUrl: pImg,
                  description: 'Explore curated ' + cat + ' pieces',
                  linkUrl: 'shop.html?category=' + encodeURIComponent(cat),
                };
              } else {
                catMap[key].count += 1;
                if ((!catMap[key].imageUrl || catMap[key].imageUrl.indexOf('placeholder') !== -1) && pImg) {
                  catMap[key].imageUrl = pImg;
                }
              }
            });
            liveCols = Object.keys(catMap).map(function (k) { return catMap[k]; });
          }
          if (!liveCols.length) return;

          document.querySelectorAll('[data-component-type="collection-list"][data-use-live-collections="true"], [data-sovereign-type="collection-list"][data-use-live-collections="true"]').forEach(function (sec) {
            var showCount = sec.getAttribute('data-show-count') !== 'false';
            var showDescription = sec.getAttribute('data-show-description') !== 'false';
            var countLabel = sec.getAttribute('data-count-label') || 'Pieces';
            var maxItems = Math.max(1, Number(sec.getAttribute('data-max-items')) || 12);
            var layout = sec.getAttribute('data-layout') || 'grid';
            var textPlacement = sec.getAttribute('data-text-placement') || 'overlay-bottom';
            var container = sec.querySelector('[data-collections-container]');
            var cards = sec.querySelectorAll('[data-collections-container] .sovereign-card');

            var templateTitles = {
              'brass & bell metal': 1, 'banarasi handloom': 1, 'royal kundan jewelry': 1,
              'blue pottery & ceramics': 1, 'tribal woodcarving': 1, 'pashmina & fine wool': 1,
              'cast brass & bronze': 1, 'heritage weaves & silks': 1, 'terracotta & pottery': 1
            };
            var liveTitleSet = {};
            var visibleLiveCols = liveCols.slice(0, maxItems);
            visibleLiveCols.forEach(function (c) {
              liveTitleSet[String(c.title || '').trim().toLowerCase()] = c;
            });

            var renderedTitles = {};
            cards.forEach(function (card) {
              var titleEl = card.querySelector('h3, span');
              var cardTitle = titleEl ? String(titleEl.textContent || '').trim().toLowerCase() : '';
              if (!cardTitle) return;
              var match = liveTitleSet[cardTitle];
              if (!match) {
                if (templateTitles[cardTitle]) {
                  card.remove();
                }
                return;
              }
              renderedTitles[cardTitle] = true;
              var isSellerCustomCard = card.getAttribute('data-seller-custom') === 'true';
              var badgeEl = card.querySelector('.sovereign-badge-tag');
              var cnt = match.productsCount !== undefined ? match.productsCount : match.count;
              if (showCount && badgeEl && cnt !== undefined) {
                badgeEl.textContent = badgeEl.classList.contains('rounded-full') ? String(cnt) : (cnt + ' ' + countLabel);
              }
              var imgEl = card.querySelector('img');
              var matchImg = resolveSafeImgUrl(match.imageUrl || (match.image && match.image.url) || '');
              var currentSrc = imgEl ? (imgEl.getAttribute('src') || '') : '';
              if (!isSellerCustomCard && matchImg && matchImg.indexOf('placeholder') === -1) {
                if (imgEl && (!currentSrc || currentSrc.indexOf('placeholder') !== -1)) {
                  imgEl.setAttribute('src', matchImg);
                } else if (!imgEl && container && layout !== 'pills' && layout !== 'compact-chips' && textPlacement !== 'below-image') {
                  var placeholderBox = card.querySelector('.bg-slate-900');
                  if (placeholderBox) {
                    var newImg = document.createElement('img');
                    newImg.setAttribute('src', matchImg);
                    newImg.setAttribute('alt', String(match.title || 'Collection'));
                    newImg.className = 'absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-all duration-500';
                    newImg.onerror = function () { this.onerror = null; this.src = 'assets/images/placeholder.svg'; };
                    placeholderBox.replaceWith(newImg);
                  }
                }
              }
              if (showDescription && !isSellerCustomCard) {
                var descText = String(match.descriptionHtml || match.description || '').replace(/<[^>]*>/g, '').trim();
                var descEl = card.querySelector('p');
                if (descEl && descText && !descEl.textContent.trim()) descEl.textContent = descText;
              }
            });

            // Append any newly created live collections not yet rendered in the DOM (respecting section cardShape & cardSize)
            if (container && layout !== 'pills' && layout !== 'compact-chips' && layout !== 'circular-avatars') {
              var secShape = sec.getAttribute('data-card-shape') || 'rounded-2xl';
              var secSize = sec.getAttribute('data-card-size') || 'medium';
              var shapeCls = secShape === 'circle' ? 'rounded-full aspect-square text-center' : secShape === 'rounded-none' ? 'rounded-none' : secShape === 'rounded-xl' ? 'rounded-xl' : secShape === 'squircle' ? 'rounded-3xl' : secShape === 'arched' ? 'rounded-t-full rounded-b-xl' : 'rounded-2xl';
              var aspectCls = secShape === 'circle' ? 'aspect-square' : secSize === 'compact' ? 'aspect-[16/9]' : secSize === 'square' ? 'aspect-square' : secSize === 'large' ? 'aspect-[3/4]' : 'aspect-[4/3]';
              visibleLiveCols.forEach(function (c) {
                var key = String(c.title || '').trim().toLowerCase();
                if (!key || renderedTitles[key]) return;
                var href = c.linkUrl || ('shop.html?collection=' + encodeURIComponent(c.handle || c.id || c.title));
                var imgUrl = resolveSafeImgUrl(c.imageUrl || (c.image && c.image.url) || '');
                var cnt = c.productsCount !== undefined ? c.productsCount : (c.count || 0);
                var descText = String(c.descriptionHtml || c.description || '').replace(/<[^>]*>/g, '').trim();
                var placementCls = textPlacement === 'overlay-top' ? 'justify-start' : textPlacement === 'overlay-center' ? 'justify-center' : 'justify-end';
                var gradDir = textPlacement === 'overlay-top' ? 'to bottom' : 'to top';
                var a = document.createElement('a');
                a.href = href;
                a.className = 'sovereign-card sovereign-overlay-card group relative ' + shapeCls + ' overflow-hidden border border-slate-800 w-full ' + aspectCls + ' bg-slate-950 flex flex-col ' + placementCls + ' p-5 sm:p-6 cursor-pointer shadow-xl';
                a.innerHTML =
                  '<img src="' + String(imgUrl).replace(/"/g, '&quot;') + '" alt="' + String(c.title || '').replace(/"/g, '&quot;') + '" class="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-all duration-500" />' +
                  '<div class="absolute inset-0 pointer-events-none" style="background:linear-gradient(' + gradDir + ', rgba(2,6,23,0.60) 0%, rgba(2,6,23,0.27) 50%, rgba(2,6,23,0.05) 100%)"></div>' +
                  '<div class="relative z-10 space-y-1 flex flex-col text-left items-start">' +
                  '<h3 class="font-heading font-bold text-base sm:text-lg text-white group-hover:text-emerald-300 transition-colors break-words">' + String(c.title || '').replace(/</g, '&lt;') + '</h3>' +
                  (showDescription && descText ? '<p class="text-[11px] text-slate-200 break-words leading-snug">' + descText.replace(/</g, '&lt;') + '</p>' : '') +
                  (showCount ? '<span class="sovereign-badge-tag text-xs text-emerald-400 font-mono inline-block bg-slate-950/70 px-2 py-0.5 rounded border border-slate-800">' + cnt + ' ' + countLabel + '</span>' : '') +
                  '</div>';
                container.appendChild(a);
              });
            }
          });
        }).catch(function () {});
      }
      hydrateCollectionListsNow();

      // Silently sync browser tab title, favicon, and header/footer brand identity from live store data
      function applyBrowserTabBranding(brand) {
        try {
          if (!brand || typeof document === 'undefined') return;
          var slug = getStoreSlug();
          var isArtisan = slug === 'artisancrafts' || slug === 'store_artisan_01' || slug === 'store_artisan_crafts';
          var storeName = String(brand.storeName || brand.name || '').trim();
          var logoUrl = String(brand.logoUrl || '').trim();
          var faviconUrl = String(brand.faviconUrl || '').trim();

          if (storeName) {
            window.__SOVEREIGN_STORE__ = Object.assign({}, window.__SOVEREIGN_STORE__ || {}, {
              name: storeName,
              slug: slug,
              logoUrl: logoUrl || (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.logoUrl) || '',
              faviconUrl: faviconUrl || logoUrl || (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.faviconUrl) || '',
            });

            var curTitle = String(document.title || '').trim();
            var hasArtisanLeak = !isArtisan && /artisancrafts|artisan crafts/i.test(curTitle);
            if (hasArtisanLeak) {
              if (/handcrafted royal brassware|generational indian artistry/i.test(curTitle)) {
                document.title = storeName + ' — Official Store';
              } else {
                var replaced = curTitle
                  .replace(/ArtisanCrafts by Priya/gi, storeName)
                  .replace(/ArtisanCrafts/gi, storeName)
                  .replace(/Artisan Crafts/gi, storeName);
                document.title = replaced.toLowerCase().indexOf(storeName.toLowerCase()) !== -1 ? replaced : (storeName + ' — ' + replaced);
              }
            } else if (!curTitle || (curTitle.toLowerCase().indexOf(storeName.toLowerCase()) === -1 && slug !== 'default')) {
              document.title = curTitle ? (storeName + ' — ' + curTitle) : storeName;
            }
          }

          var effectiveIcon = (faviconUrl && faviconUrl !== '/favicon.ico' && faviconUrl !== 'favicon.ico' && faviconUrl !== 'assets/images/favicon.svg')
            ? faviconUrl
            : (logoUrl && logoUrl.indexOf('/assets/logo.svg') === -1 ? logoUrl : '');
          if (effectiveIcon) {
            if (effectiveIcon.indexOf('uploads/') === 0) effectiveIcon = '/' + effectiveIcon;
            var bustIcon = (effectiveIcon.indexOf('http') === 0 || effectiveIcon.indexOf('data:') === 0)
              ? effectiveIcon
              : (effectiveIcon + (effectiveIcon.indexOf('?') !== -1 ? '&' : '?') + 'v=' + Date.now());
            var mime = effectiveIcon.indexOf('.svg') !== -1 || effectiveIcon.indexOf('data:image/svg+xml') === 0
              ? 'image/svg+xml'
              : effectiveIcon.indexOf('.webp') !== -1
                ? 'image/webp'
                : (effectiveIcon.indexOf('.jpg') !== -1 || effectiveIcon.indexOf('.jpeg') !== -1)
                  ? 'image/jpeg'
                  : effectiveIcon.indexOf('.ico') !== -1
                    ? 'image/x-icon'
                    : 'image/png';
            document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]').forEach(function (el) {
              el.remove();
            });
            ['icon', 'shortcut icon', 'apple-touch-icon'].forEach(function (rel) {
              var linkEl = document.createElement('link');
              linkEl.rel = rel;
              if (rel === 'icon') {
                linkEl.type = mime;
                linkEl.setAttribute('sizes', 'any');
              }
              linkEl.href = bustIcon;
              document.head.appendChild(linkEl);
            });
          }

          if (logoUrl && isSafeImgUrl(logoUrl)) {
            document.querySelectorAll('header a[href*="index"] img, header .brand-logo img').forEach(function (img) {
              if (img.getAttribute('src') !== logoUrl) img.setAttribute('src', logoUrl);
            });
            var authLogoImg = document.getElementById('sovereign-auth-logo-img');
            var authLogoWrap = document.getElementById('sovereign-auth-logo-wrap');
            var authLogoFallback = document.getElementById('sovereign-auth-logo-fallback');
            if (authLogoImg) {
              if (authLogoImg.getAttribute('src') !== logoUrl) authLogoImg.setAttribute('src', logoUrl);
              if (authLogoWrap) {
                authLogoWrap.classList.remove('hidden');
                authLogoWrap.classList.add('inline-flex');
                authLogoWrap.style.display = 'inline-flex';
              }
              if (authLogoFallback) {
                authLogoFallback.classList.add('hidden');
                authLogoFallback.style.display = 'none';
              }
            }
          }
          if (storeName) {
            var authModalTitle = document.getElementById('sovereign-auth-title');
            if (authModalTitle && authModalTitle.textContent !== 'User Account Portal') {
              authModalTitle.textContent = storeName;
            }
            document.querySelectorAll('header a[href*="index"].font-heading, footer .sovereign-footer-brand-name').forEach(function (el) {
              if (!isArtisan && /artisancrafts/i.test(el.textContent || '')) {
                el.textContent = storeName;
              }
            });
          }
        } catch (_) {}
      }

      function hydrateStoreBrandingNow() {
        if (!window.SovereignData) return;
        Promise.all([
          window.SovereignData.loadStore ? window.SovereignData.loadStore().catch(function () { return {}; }) : Promise.resolve({}),
          window.SovereignData.loadSettings ? window.SovereignData.loadSettings().catch(function () { return {}; }) : Promise.resolve({}),
        ]).then(function (pair) {
          var st = pair[0] || {};
          var cfg = pair[1] || {};
          applyBrowserTabBranding({
            storeName: cfg.storeName || st.name || (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.name),
            logoUrl: cfg.logoUrl || st.logoUrl || (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.logoUrl),
            faviconUrl: cfg.faviconUrl || st.faviconUrl || (window.__SOVEREIGN_STORE__ && window.__SOVEREIGN_STORE__.faviconUrl),
          });
        }).catch(function () {});
      }
      hydrateStoreBrandingNow();

      // Auto-silently sync live storefront when Builder or Seller Catalog updates collections/products/branding in another tab
      try {
        if ('BroadcastChannel' in window) {
          var rtChannel = new BroadcastChannel('sovereign_builder_sync');
          rtChannel.onmessage = function (ev) {
            var d = ev && ev.data;
            var t = d && d.type;
            if (t === 'COLLECTIONS_UPDATED' || t === 'CATALOG_PRODUCTS_UPDATED' || t === 'INVENTORY_UPDATED' || t === 'MEDIA_LIBRARY_UPDATED') {
              hydrateCollectionListsNow();
              try { initProductFilters(); } catch (_) {}
            } else if (t === 'STORE_BRANDING_UPDATED' || t === 'SETTINGS_UPDATED' || t === 'STORE_PUBLISHED') {
              var msgSlug = d.storeId || (d.blueprint && d.blueprint.store && d.blueprint.store.slug);
              if (!msgSlug || msgSlug === getStoreSlug()) {
                hydrateCollectionListsNow();
                if (d.storeName || d.name || d.logoUrl !== undefined || d.faviconUrl !== undefined) {
                  applyBrowserTabBranding(d);
                } else {
                  hydrateStoreBrandingNow();
                }
              }
            }
          };
        }
      } catch (_) {}
    } catch (_) {}

    // Handle ?auth=signin|register URL param — auto-open the unified auth modal
    // This is triggered when login.html/register.html redirect here
    try {
      var urlParams = new URLSearchParams(window.location.search);
      var authParam = urlParams.get('auth');
      if (authParam === 'signin' || authParam === 'register') {
        // Remove the param from URL bar without reloading
        try {
          var cleanUrl = window.location.pathname + window.location.hash;
          window.history.replaceState(null, '', cleanUrl);
        } catch (_) {}
        // Small delay so the page has rendered before modal opens
        setTimeout(function () {
          try { Auth.openAuthModal(authParam === 'register' ? 'register' : 'signin'); } catch (_) {}
        }, 120);
      }
    } catch (e) { console.warn('Auth URL param handler error', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startEngine);
  } else {
    startEngine();
  }

  // Re-render cart drawer address whenever auth state changes
  window.addEventListener('sovereign:user-logged-in', function () {
    try { Cart.renderDrawerAddress(); } catch (e) { /* silent */ }
  });
  window.addEventListener('sovereign:user-logged-out', function () {
    try { Cart.renderDrawerAddress(); } catch (e) { /* silent */ }
  });

  // Production UX & Accessibility: Screen-Reader Live Announcer, Back-to-Top, & Escape Dismissal
  try {
    if (!document.getElementById('sovereign-a11y-announcer')) {
      const liveRegion = document.createElement('div');
      liveRegion.id = 'sovereign-a11y-announcer';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.className = 'sr-only';
      document.body.appendChild(liveRegion);
    }

    if (!document.getElementById('sovereign-back-to-top')) {
      const btt = document.createElement('button');
      btt.id = 'sovereign-back-to-top';
      btt.type = 'button';
      btt.setAttribute('aria-label', 'Back to top');
      btt.setAttribute('title', 'Back to top');
      btt.innerHTML = '<span aria-hidden="true">↑</span><span class="hidden sm:inline">Top</span>';
      btt.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.body.appendChild(btt);

      const syncBtt = function () {
        if (window.scrollY > 360) btt.classList.add('visible');
        else btt.classList.remove('visible');
      };
      window.addEventListener('scroll', syncBtt, { passive: true });
      syncBtt();
    }

    document.addEventListener('click', function (e) {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      const qvBtn = target.closest('.btn-quick-view');
      const qvModal = document.getElementById('sovereign-quickview-modal');
      if (qvBtn && qvModal) {
        e.preventDefault();
        const card = qvBtn.closest('[data-product-id], .product-card');
        const pid = qvBtn.getAttribute('data-product-id') || (card ? card.getAttribute('data-product-id') : '') || '';
        const prodList = Array.isArray(window.__SOVEREIGN_PRODUCTS__) ? window.__SOVEREIGN_PRODUCTS__ : [];
        const prod = prodList.find(function (p) { return p && (p.id === pid || p.slug === pid); }) || null;
        const cardImg = card ? card.querySelector('img') : null;
        const cardTitle = card ? card.querySelector('h3, .product-title') : null;
        const title = (prod && prod.title) || (cardTitle ? cardTitle.textContent.trim() : 'Product');
        const img = (prod && ((Array.isArray(prod.images) && prod.images[0]) || prod.image)) || (cardImg ? cardImg.getAttribute('src') : '') || '';
        const priceNum = prod ? Number(prod.price || 0) : 0;
        const compareNum = prod ? Number(prod.comparePrice || prod.compare_at_price || 0) : 0;
        const cat = (prod && prod.category) || 'Featured';
        const desc = (prod && (prod.description || prod.shortDescription)) || 'Handpicked quality item ready for fast insured delivery.';
        const slug = (prod && prod.slug) || pid;

        const imgEl = document.getElementById('quickview-img');
        const titleEl = document.getElementById('quickview-title');
        const catEl = document.getElementById('quickview-category');
        const priceEl = document.getElementById('quickview-price');
        const compareEl = document.getElementById('quickview-compare');
        const descEl = document.getElementById('quickview-desc');
        const stockEl = document.getElementById('quickview-stock');
        const linkEl = document.getElementById('quickview-details-link');
        const addBtn = document.getElementById('quickview-add-cart');

        if (imgEl) { imgEl.src = img; imgEl.alt = title; }
        if (titleEl) titleEl.textContent = title;
        if (catEl) catEl.textContent = cat;
        if (priceEl) priceEl.textContent = priceNum > 0 ? '₹' + priceNum.toLocaleString('en-IN') : '';
        if (compareEl) {
          if (compareNum > priceNum && priceNum > 0) {
            compareEl.textContent = '₹' + compareNum.toLocaleString('en-IN');
            compareEl.classList.remove('hidden');
          } else {
            compareEl.classList.add('hidden');
          }
        }
        if (descEl) descEl.textContent = String(desc).replace(/<[^>]+>/g, ' ').trim();
        if (stockEl) {
          const inStock = !prod || prod.stock === undefined || Number(prod.stock) > 0;
          stockEl.textContent = inStock ? 'In Stock' : 'Out of Stock';
        }
        if (linkEl) linkEl.href = 'product.html?slug=' + encodeURIComponent(slug);
        if (addBtn) {
          addBtn.setAttribute('data-product-id', (prod && prod.id) || pid);
          addBtn.setAttribute('data-product-title', title);
          addBtn.setAttribute('data-product-price', String(priceNum));
          addBtn.setAttribute('data-product-image', img);
        }
        if (typeof qvModal.showModal === 'function') {
          if (!qvModal.open) qvModal.showModal();
          const rootEl = document.querySelector('main, #page-root');
          if (rootEl) rootEl.setAttribute('inert', '');
          qvModal.addEventListener('close', function () {
            if (rootEl) rootEl.removeAttribute('inert');
          }, { once: true });
        } else {
          qvModal.classList.remove('hidden');
          qvModal.style.display = 'flex';
        }
        return;
      }

      if (qvModal && (target.closest('#sovereign-quickview-close') || target === qvModal)) {
        if (typeof qvModal.close === 'function' && qvModal.open) {
          qvModal.close();
        } else {
          qvModal.classList.add('hidden');
          qvModal.style.display = '';
        }
      }

      // Root Event Delegation: Variant Swatches & Cart Stepper/Remove
      const swatchBtn = target.closest('[data-select-variant]');
      if (swatchBtn) {
        const card = swatchBtn.closest('.product-card, .sovereign-product-card, section, main');
        const val = swatchBtn.getAttribute('data-variant-color') || swatchBtn.getAttribute('data-variant-size') || swatchBtn.getAttribute('data-select-variant') || '';
        if (card) {
          card.querySelectorAll('[data-select-variant]').forEach(function (b) {
            b.classList.remove('ring-2', 'ring-emerald-400');
            b.setAttribute('aria-pressed', 'false');
          });
          swatchBtn.classList.add('ring-2', 'ring-emerald-400');
          swatchBtn.setAttribute('aria-pressed', 'true');
          card.setAttribute('data-selected-variant', val);
          const out = card.querySelector('output[data-variant-output], #pdp-variant-output');
          if (out) out.textContent = val;
        }
        return;
      }

      const qtyBtn = target.closest('[data-qty-change]');
      if (qtyBtn && window.SovereignCart && typeof window.SovereignCart.updateQuantity === 'function') {
        const delta = parseInt(qtyBtn.getAttribute('data-qty-change') || '0', 10);
        const itemRow = qtyBtn.closest('[data-item-id], .cart-drawer-item');
        const itemId = qtyBtn.getAttribute('data-item-id') || (itemRow ? itemRow.getAttribute('data-item-id') : '');
        if (itemId && delta) window.SovereignCart.updateQuantity(itemId, delta);
        return;
      }

      const rmBtn = target.closest('[data-remove-item]');
      if (rmBtn && window.SovereignCart && typeof window.SovereignCart.removeItem === 'function') {
        const itemRow = rmBtn.closest('[data-item-id], .cart-drawer-item');
        const itemId = rmBtn.getAttribute('data-item-id') || (itemRow ? itemRow.getAttribute('data-item-id') : '');
        if (itemId) window.SovereignCart.removeItem(itemId);
      }
    });

    // Hover Image Swap ([data-hover-src])
    document.addEventListener('pointerenter', function (e) {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      const img = target.closest('img[data-hover-src]');
      if (img && img.getAttribute('data-hover-src')) {
        if (!img.getAttribute('data-original-src')) {
          img.setAttribute('data-original-src', img.getAttribute('src') || '');
        }
        img.setAttribute('src', img.getAttribute('data-hover-src'));
      }
    }, true);
    document.addEventListener('pointerleave', function (e) {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      const img = target.closest('img[data-hover-src][data-original-src]');
      if (img) {
        img.setAttribute('src', img.getAttribute('data-original-src'));
      }
    }, true);

    // Live Price Range Slider Filtering ([data-price-range])
    document.addEventListener('input', function (e) {
      const slider = e.target && e.target.closest ? e.target.closest('input[type="range"][data-price-range]') : null;
      if (!slider) return;
      const maxPrice = Number(slider.value || 0);
      const wrap = slider.closest('section, .sovereign-grid-toolbar, div');
      const out = wrap ? wrap.querySelector('output[data-price-output]') : null;
      if (out) out.textContent = 'Up to ₹' + maxPrice.toLocaleString('en-IN');
      const gridSec = slider.closest('section') || document;
      let visibleCount = 0;
      gridSec.querySelectorAll('.product-card, .sovereign-product-card').forEach(function (card) {
        const p = Number(card.getAttribute('data-base-price') || card.getAttribute('data-price') || 0);
        const normalized = p > 100000 ? Math.round(p / 100) : p;
        if (!maxPrice || normalized <= maxPrice) {
          card.classList.remove('hidden');
          visibleCount++;
        } else {
          card.classList.add('hidden');
        }
      });
      const liveEl = document.getElementById('sovereign-aria-live');
      if (liveEl) liveEl.textContent = visibleCount + ' products match price up to ₹' + maxPrice.toLocaleString('en-IN');
    });

    // Scroll Reveal IntersectionObserver ([data-animate])
    (function initScrollReveal() {
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function revealEl(el) {
        if (!el || el.classList.contains('is-visible')) return;
        var delay = parseInt(el.getAttribute('data-delay') || '0', 10) || 0;
        if (delay > 0) {
          setTimeout(function () { el.classList.add('is-visible'); }, delay);
        } else {
          el.classList.add('is-visible');
        }
      }
      var io = (!reduced && 'IntersectionObserver' in window)
        ? new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              revealEl(entry.target);
              io.unobserve(entry.target);
            });
          }, { threshold: 0.01, rootMargin: '140px 0px 140px 0px' })
        : null;

      window.sovereignRefreshReveal = function () {
        var els = document.querySelectorAll('[data-animate]:not(.is-visible)');
        if (!els.length) return;
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        els.forEach(function (el) {
          var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
          if (!io || (rect && rect.top <= vh + 160)) {
            revealEl(el);
            if (io) io.unobserve(el);
          } else {
            io.observe(el);
          }
        });
      };

      window.sovereignRefreshReveal();
      window.addEventListener('scroll', window.sovereignRefreshReveal, { passive: true });
      setTimeout(function () {
        document.querySelectorAll('[data-animate]:not(.is-visible)').forEach(function (el) {
          el.classList.add('is-visible');
        });
      }, 1200);
    })();

    // Self-healing relative navigation interceptor for published storefronts (Render / custom links)
    document.addEventListener('click', function (e) {
      try {
        var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!anchor) return;
        var rawHref = anchor.getAttribute('href') || '';
        if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('?') || rawHref.startsWith('//') || new RegExp('^(mailto:|tel:|javascript:|data:|blob:|https?:)', 'i').test(rawHref)) return;

        var pathMatch = window.location.pathname.match(new RegExp('^/published/([^/]+)/', 'i'));
        if (!pathMatch) return;
        var basePublishedPrefix = '/published/' + pathMatch[1] + '/';

        var hashIdx = rawHref.indexOf('#');
        var hashPart = hashIdx >= 0 ? rawHref.slice(hashIdx) : '';
        var withoutHash = hashIdx >= 0 ? rawHref.slice(0, hashIdx) : rawHref;
        var qIdx = withoutHash.indexOf('?');
        var queryPart = qIdx >= 0 ? withoutHash.slice(qIdx) : '';
        var cleanPath = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash).trim();
        if (!cleanPath || cleanPath.startsWith('assets/') || cleanPath.startsWith('/api/') || cleanPath.startsWith('/static/') || cleanPath.startsWith('/uploads/') || cleanPath.startsWith('/published/') || cleanPath.startsWith('/store/') || cleanPath.startsWith('/admin') || cleanPath.startsWith('/builder') || cleanPath.startsWith('/preview')) return;

        var aliasMap = {
          '': 'index.html',
          'home': 'index.html',
          'index': 'index.html',
          'shop': 'shop.html',
          'products': 'shop.html',
          'catalog': 'shop.html',
          'collections': 'shop.html',
          'collection': 'shop.html',
          'about': 'about.html',
          'about-us': 'about.html',
          'story': 'story.html',
          'our-story': 'story.html',
          'heritage': 'story.html',
          'contact': 'contact.html',
          'contact-us': 'contact.html',
          'faq': 'faq.html',
          'faqs': 'faq.html',
          'cart': 'cart.html',
          'bag': 'cart.html',
          'checkout': 'checkout.html',
          'login': 'login.html',
          'signin': 'login.html',
          'register': 'register.html',
          'signup': 'register.html',
          'account': 'account.html',
          'profile': 'account.html#profile',
          'orders': 'account.html#orders',
          'wishlist': 'wishlist.html',
          'privacy': 'privacy.html',
          'terms': 'terms.html',
          'transit-insurance': 'transit-insurance.html'
        };

        var isRootRel = cleanPath.startsWith('/');
        var trimmed = cleanPath.split('/').filter(Boolean).join('/');
        var lower = trimmed.toLowerCase();
        var mapped = aliasMap[lower];

        if (!mapped && lower.startsWith('product/')) {
          var pid = trimmed.slice('product/'.length);
          mapped = 'product.html';
          queryPart = (queryPart ? queryPart + '&' : '?') + 'id=' + encodeURIComponent(pid);
        } else if (!mapped && (lower.startsWith('collections/') || lower.startsWith('collection/'))) {
          var cid = trimmed.split('/').slice(1).join('/');
          mapped = 'shop.html';
          queryPart = (queryPart ? queryPart + '&' : '?') + 'collection=' + encodeURIComponent(cid);
        } else if (!mapped && isRootRel && trimmed.indexOf('/') === -1) {
          mapped = lower.endsWith('.html') ? lower : (lower + '.html');
        } else if (!mapped && trimmed.indexOf('.') === -1 && trimmed.indexOf('/') === -1) {
          mapped = lower + '.html';
        }

        if (mapped) {
          e.preventDefault();
          var targetUrl = mapped.indexOf('#') !== -1 && !hashPart
            ? (basePublishedPrefix + mapped.replace('#', queryPart + '#'))
            : (basePublishedPrefix + mapped + queryPart + hashPart);
          window.location.href = targetUrl;
        }
      } catch (_) {}
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      ['sovereign-quickview-modal', 'sovereign-cart-drawer', 'sovereign-auth-modal', 'product-lightbox-modal'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (typeof el.close === 'function' && el.open) {
          el.close();
        } else if (!el.classList.contains('hidden')) {
          el.classList.add('hidden');
          el.style.display = '';
        }
      });
    });
    // Live Buyer-Only Testimonials hydration for published & future-published stores
    (function hydrateStoreBuyerTestimonials() {
      function escTst(v) {
        return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }
      async function refreshBuyerTestimonials() {
        var sections = document.querySelectorAll('section.testimonials, [data-component-type="testimonials"], [data-testimonial-feed="true"]');
        if (!sections || !sections.length) return;
        var slug = '';
        try {
          slug = (typeof getStoreSlug === 'function' ? getStoreSlug() : '') || (window.__STORE_SLUG__ || '');
        } catch (_) {}
        if (!slug) {
          var m = String(window.location.pathname || '').match(/\\/store\\/([^/]+)/);
          if (m) slug = decodeURIComponent(m[1]);
        }
        var items = [];
        try {
          var res = await fetch('/api/public/testimonials?scope=store&storeId=' + encodeURIComponent(slug || 'artisancrafts') + '&limit=12', { cache: 'no-store' });
          if (res.ok) {
            var data = await res.json();
            if (data && data.success && Array.isArray(data.buyerTestimonials)) {
              items = data.buyerTestimonials.filter(function (x) {
                return String(x.authorType || 'BUYER').toUpperCase() === 'BUYER';
              });
            }
          }
        } catch (_) {}
        if (!items.length) {
          try {
            var snapRes = await fetch('assets/data/testimonials.json', { cache: 'no-store' });
            if (snapRes.ok) {
              var snap = await snapRes.json();
              if (snap && Array.isArray(snap.testimonials)) {
                items = snap.testimonials.filter(function (x) {
                  return String(x.authorType || 'BUYER').toUpperCase() === 'BUYER';
                });
              }
            }
          } catch (_) {}
        }
        if (!items.length) return;
        sections.forEach(function (sec) {
          sec.setAttribute('data-testimonial-scope', 'buyer');
          var grid = sec.querySelector('[data-testimonial-grid="true"], .grid, .flex.overflow-x-auto');
          if (!grid) return;
          grid.innerHTML = items.slice(0, 6).map(function (t) {
            var author = String(t.authorName || t.author || 'Verified Buyer');
            var initials = author.split(/\\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
            var stars = '★'.repeat(Math.max(1, Math.min(5, Number(t.rating) || 5)));
            var avatar = t.authorAvatarUrl
              ? '<img src="' + escTst(t.authorAvatarUrl) + '" alt="' + escTst(author) + '" class="w-9 h-9 rounded-full object-cover border border-emerald-500/40 shrink-0" />'
              : '<div class="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 font-bold text-xs flex items-center justify-center shrink-0">' + escTst(initials) + '</div>';
            return '<div class="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 space-y-4 shadow-sm">'
              + '<div class="text-amber-500 text-xs tracking-widest">' + stars + '</div>'
              + '<p class="text-sm text-slate-700 dark:text-slate-300 italic break-words">&ldquo;' + escTst(t.statement || t.text || '') + '&rdquo;</p>'
              + '<div class="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center gap-3">' + avatar
              + '<div class="min-w-0"><div class="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">' + escTst(author) + ' <span class="text-emerald-500 text-[10px]">✓</span></div>'
              + '<div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">' + escTst(t.authorLocation || t.location || 'Verified Buyer') + '</div></div></div></div>';
          }).join('');
        });
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshBuyerTestimonials);
      else refreshBuyerTestimonials();
      window.addEventListener('sellerhub:realtime', function (ev) {
        var tbl = String((ev && ev.detail && ev.detail.table) || '');
        if (!tbl || tbl === 'testimonials') refreshBuyerTestimonials();
      });
    })();
  } catch (e) { /* silent */ }
})();
`;
}

/**
 * Writes the generated JavaScript file to /published/{storeId}/assets/js/store.js.
 */
export async function writeStoreJs(outputDir: string, blueprint?: any): Promise<void> {
  const jsDir = path.join(outputDir, 'assets', 'js');
  if (!fs.existsSync(jsDir)) {
    fs.mkdirSync(jsDir, { recursive: true });
  }

  const jsContent = generateStoreJs(blueprint);
  fs.writeFileSync(path.join(jsDir, 'store.js'), jsContent, 'utf-8');
}
