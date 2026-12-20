/**
 * Sovereign Product Data Fetcher
 * Injected into published product.html pages to dynamically load product
 * details (photos, specifications, price, checkout) by ID from the URL.
 *
 * Reads product ID from:
 *  - URL path: /product/<id> or /product/<slug>
 *  - Query param: ?id=<id> or ?productId=<id> or ?slug=<slug>
 *
 * Fetches from: /api/product/<id>?storeId=<storeId>
 * Then populates all [id="product-detail-*"] elements and
 * [data-product-*] attributes on the page.
 */
(function () {
  if (typeof window === 'undefined') return;
  if (window.__sellerhubProductDataFetcherInit) return;
  window.__sellerhubProductDataFetcherInit = true;

  function resolveStoreId() {
    try {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('storeId') || params.get('store') || '';
      if (s) return s;
      const meta = document.querySelector('meta[name="store-slug"]');
      if (meta && meta.content) return meta.content;
      const rawCur = localStorage.getItem('sellerhub_current_store');
      if (rawCur) {
        const pc = JSON.parse(rawCur);
        if (pc && (pc.slug || pc.id)) return pc.slug || pc.id;
      }
      const winStore = window.__SOVEREIGN_STORE__;
      if (winStore && (winStore.slug || winStore.id)) return winStore.slug || winStore.id;
    } catch (_) {}
    return 'artisancrafts';
  }

  function resolveProductId() {
    try {
      const params = new URLSearchParams(window.location.search);
      const id =
        params.get('id') ||
        params.get('productId') ||
        params.get('slug') ||
        params.get('product');
      if (id) return id;

      const path = window.location.pathname || '';
      const m = path.match(/\/product\/([^/?#]+)/);
      if (m && m[1]) return m[1];

      // Fallback: check for pre-injected global from API route
      if (window.__SOVEREIGN_PRODUCT__ && window.__SOVEREIGN_PRODUCT__.id) {
        return window.__SOVEREIGN_PRODUCT__.id;
      }
    } catch (_) {}
    return null;
  }

  function formatPriceRupees(value, currency = 'INR') {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(n);
  }

  function setEl(id, value) {
    try {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.value = value != null ? value : '';
      } else if (el.tagName === 'IMG') {
        if (value) el.src = value;
        el.alt = el.alt || value || '';
      } else {
        el.textContent = value != null ? value : '';
      }
    } catch (_) {}
  }

  function setAttr(id, attr, value) {
    try {
      const el = document.getElementById(id);
      if (el && value != null) el.setAttribute(attr, value);
    } catch (_) {}
  }

  function showEl(id, show) {
    try {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.display = show ? '' : 'none';
    } catch (_) {}
  }

  function populateProduct(p, storeId) {
    if (!p) return;

    // Page title & SEO
    if (p.title) {
      const t = document.querySelector('title');
      if (t) t.textContent = `${p.title} | ${p.storeName || 'Store'}`;
      const h1 = document.getElementById('product-detail-title');
      if (h1) h1.textContent = p.title;
    }
    if (p.category) setEl('product-detail-category', p.category);
    if (p.badgeText) setEl('product-detail-badge', p.badgeText);
    if (p.description) setEl('product-detail-description', p.description);

    // Price
    const priceInRupees =
      p.priceInRupees != null
        ? Number(p.priceInRupees)
        : p.priceInPaise != null
        ? Math.round(p.priceInPaise / 100)
        : typeof p.price === 'number' && p.price >= 100000 && p.price % 100 === 0
        ? p.price / 100
        : Number(p.price) || 0;
    const compareInRupees =
      p.comparePriceInRupees != null
        ? Number(p.comparePriceInRupees)
        : p.comparePriceInPaise != null
        ? Math.round(p.comparePriceInPaise / 100)
        : p.baseMrp != null
        ? Number(p.baseMrp)
        : typeof p.comparePrice === 'number' && p.comparePrice >= 100000 && p.comparePrice % 100 === 0
        ? p.comparePrice / 100
        : null;
    const hasDiscount = compareInRupees && compareInRupees > priceInRupees && priceInRupees > 0;

    setEl('product-detail-price', formatPriceRupees(priceInRupees, p.currency || 'INR'));
    if (hasDiscount) {
      setEl('product-detail-compare-price', formatPriceRupees(compareInRupees, p.currency || 'INR'));
      showEl('product-detail-compare-price', true);
      const discPct = Math.round(((compareInRupees - priceInRupees) / compareInRupees) * 100);
      setEl('product-detail-discount-badge', `Save ${discPct}%`);
      showEl('product-detail-discount-badge', true);
      const savings = compareInRupees - priceInRupees;
      setEl('product-detail-savings-amount', `You save ${formatPriceRupees(savings, p.currency || 'INR')}`);
      showEl('product-detail-savings-amount', true);
    } else {
      showEl('product-detail-compare-price', false);
      showEl('product-detail-discount-badge', false);
      showEl('product-detail-savings-amount', false);
    }

    // Stock / badges
    setEl('product-stock-badge', p.stockStatus === 'out_of_stock' ? 'Out of Stock' : 'In Stock & Ready to Dispatch');
    if (p.stockAssuredTag) setEl('product-trust-assured', p.storeAssuredTag || p.stockAssuredTag);
    if (p.dispatchTime) setEl('product-trust-dispatch', p.dispatchTime);
    if (p.returnPolicy) setEl('product-trust-return', p.returnPolicy);
    if (p.isCodAvailable !== false) setEl('product-trust-cod', 'COD Available');

    // Delivery estimate
    if (p.deliveryTime) setEl('product-delivery-subtext', p.deliveryTime);

    // Images gallery
    const images = Array.isArray(p.images) && p.images.length > 0 ? p.images : [p.coverImageUrl || 'assets/images/placeholder.svg'];
    const mainImg = document.getElementById('product-detail-main-image');
    if (mainImg && images[0]) {
      mainImg.src = images[0];
      mainImg.alt = p.title || 'Product';
    }
    const thumbsContainer = document.getElementById('product-detail-thumbs');
    if (thumbsContainer) {
      thumbsContainer.innerHTML = '';
      images.forEach((src, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all p-0 ${idx === 0 ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-800 opacity-60 hover:opacity-100'}`;
        btn.onclick = () => {
          if (mainImg) mainImg.src = src;
          thumbsContainer.querySelectorAll('button').forEach((b, i) => {
            b.className = `w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all p-0 ${i === idx ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-800 opacity-60 hover:opacity-100'}`;
          });
        };
        const img = document.createElement('img');
        img.src = src;
        img.alt = `${p.title || 'Product'} thumbnail ${idx + 1}`;
        img.className = 'w-full h-full object-cover';
        btn.appendChild(img);
        thumbsContainer.appendChild(btn);
      });
    }

    // Video
    if (p.videoUrl) {
      const videoWrap = document.getElementById('product-video-showcase');
      const videoEl = document.getElementById('product-detail-video-player');
      if (videoWrap) videoWrap.classList.remove('hidden');
      if (videoEl) videoEl.src = p.videoUrl;
    }

    // Specifications grid
    const specsGrid = document.getElementById('product-specifications-grid');
    const specsBody = document.getElementById('product-detail-specs-body');
    const specsWrap = document.getElementById('product-detail-specs-wrap');
    const specsToggle = document.getElementById('product-specs-toggle-wrap');

    const specs = p.specifications || {};
    const hasSpecs = Object.keys(specs).length > 0;

    if (specsGrid && hasSpecs) {
      specsGrid.innerHTML = '';
      Object.entries(specs).forEach(([key, val]) => {
        const card = document.createElement('div');
        card.className = 'product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80';
        card.innerHTML = `
          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">${key}</span>
          <span class="product-spec-val text-white font-medium">${val}</span>
        `;
        specsGrid.appendChild(card);
      });
      showEl(specsToggle, true);
    }

    if (specsBody && hasSpecs) {
      specsBody.innerHTML = '';
      Object.entries(specs).forEach(([key, val]) => {
        const row = document.createElement('tr');
        row.innerHTML = `<td class="py-1 text-slate-400 text-xs">${key}</td><td class="py-1 text-white text-xs font-mono">${val}</td>`;
        specsBody.appendChild(row);
      });
      showEl(specsWrap, true);
    }

    // Manufacturing info
    const mfgGrid = document.getElementById('product-manufacturing-grid');
    const mfgInfo = p.manufacturingInfo || {};
    const hasMfg = Object.keys(mfgInfo).length > 0;
    if (mfgGrid && hasMfg) {
      mfgGrid.innerHTML = '';
      Object.entries(mfgInfo).forEach(([key, val]) => {
        const card = document.createElement('div');
        card.className = 'product-spec-card p-3 rounded-xl bg-slate-900/80 border border-slate-800/80';
        card.innerHTML = `
          <span class="product-spec-key text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">${key}</span>
          <span class="product-spec-val text-white font-medium">${val}</span>
        `;
        mfgGrid.appendChild(card);
      });
    }

    // Warranty info
    const warrInfo = p.warrantyInfo || {};
    const hasWarr = Object.keys(warrInfo).length > 0;
    const warrantyContainer = document.getElementById('product-warranty-container');
    if (warrantyContainer && hasWarr) {
      warrantyContainer.innerHTML = '';
      Object.entries(warrInfo).forEach(([key, val]) => {
        const row = document.createElement('div');
        row.className = 'flex justify-between text-xs border-b border-slate-800 py-1';
        row.innerHTML = `<span class="text-slate-400">${key}</span><span class="text-white font-mono">${val}</span>`;
        warrantyContainer.appendChild(row);
      });
      showEl(warrantyContainer, true);
    }

    // Contact / support
    const supportPhone = p.supportPhone || p.supportWhatsapp || '';
    const supportEmail = p.supportEmail || '';
    const supportHours = p.supportHours || 'Mon–Sat, 10:00 AM – 7:00 PM';
    setEl('product-detail-support-phone', supportPhone);
    setEl('product-detail-support-email', supportEmail);
    setEl('product-detail-support-hours', supportHours);

    // Provenance
    const provenance = document.getElementById('product-detail-provenance-text');
    if (provenance && (p.origin || p.craftTechnique || p.artisanGuild)) {
      provenance.textContent = `${p.origin || 'India'} • ${p.craftTechnique || 'Handcrafted'} • ${p.artisanGuild || 'Artisan Guild'}`;
    }

    // Rating / reviews
    setEl('product-detail-rating-num', p.rating || 4.8);
    setEl('product-detail-review-count', (p.reviewCount || 0) + ' verified reviews');

    // Quick view modal data
    const qvImg = document.getElementById('quickview-img');
    const qvTitle = document.getElementById('quickview-title');
    const qvPrice = document.getElementById('quickview-price');
    const qvDesc = document.getElementById('quickview-desc');
    const qvCat = document.getElementById('quickview-category');
    const qvStock = document.getElementById('quickview-stock');
    const qvDetails = document.getElementById('quickview-details-link');
    if (qvImg && images[0]) qvImg.src = images[0];
    if (qvTitle && p.title) qvTitle.textContent = p.title;
    if (qvPrice) qvPrice.textContent = formatPriceRupees(priceInRupees, p.currency || 'INR');
    if (qvDesc && p.description) qvDesc.textContent = p.description;
    if (qvCat && p.category) qvCat.textContent = p.category;
    if (qvStock) qvStock.textContent = p.stockStatus === 'out_of_stock' ? 'Out of Stock' : 'In Stock';
    if (qvDetails && p.id) {
      qvDetails.href = `product.html?id=${encodeURIComponent(p.id)}&storeId=${encodeURIComponent(storeId)}`;
    }

    // Add to cart button - wire to preview commerce store
    const addBtns = document.querySelectorAll('[data-action="quick-add"], #quickview-add-cart, [data-tpl-add]');
    addBtns.forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        try {
          const evt = new CustomEvent('sovereign:add-to-cart', {
            detail: {
              productId: p.id,
              productId: p.id,
              name: p.title || 'Product',
              price: priceInRupees * 100,
              basePrice: priceInRupees,
              image: images[0] || '',
              category: p.category || 'General',
              stockStatus: p.stockStatus || 'in_stock',
              storeId,
            },
          });
          window.dispatchEvent(evt);
        } catch (_) {}
        // Show toast
        try {
          const toast = document.getElementById('sovereign-toast-popover');
          if (toast) {
            toast.textContent = `Added "${p.title || 'Item'}" to bag`;
            toast.showPopover ? toast.showPopover() : (toast.style.display = 'block');
            setTimeout(() => { toast.hidePopover ? toast.hidePopover() : (toast.style.display = 'none'); }, 2600);
          }
        } catch (_) {}
      };
    });

    // Mark page as hydrated
    document.body.setAttribute('data-product-hydrated', p.id);
    window.dispatchEvent(new CustomEvent('sovereign:product-loaded', { detail: { product: p, storeId } }));
  }

  async function loadProduct() {
    const productId = resolveProductId();
    const storeId = resolveStoreId();
    if (!productId) return;

    // Check if product data was already injected by the API route (SSR)
    if (window.__SOVEREIGN_PRODUCT__ && window.__SOVEREIGN_PRODUCT__.id === productId) {
      populateProduct(window.__SOVEREIGN_PRODUCT__, storeId);
      return;
    }

    // Check embedded JSON script tag
    try {
      const scriptEl = document.getElementById('sovereign-product-data');
      if (scriptEl && scriptEl.textContent) {
        const embedded = JSON.parse(scriptEl.textContent);
        if (embedded.id === productId) {
          populateProduct(embedded, storeId);
          return;
        }
      }
    } catch (_) {}

    // Fetch from API
    try {
      const url = `/api/product/${encodeURIComponent(productId)}?storeId=${encodeURIComponent(storeId)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          populateProduct(json.data, storeId);
          return;
        }
      }
    } catch (_) {}

    // Fallback: try reading from published store data/products.json
    try {
      const dataUrl = `data/products.json?t=${Date.now()}`;
      const res = await fetch(dataUrl, { cache: 'no-store' });
      if (res.ok) {
        const products = await res.json();
        const match = Array.isArray(products)
          ? products.find((p) => p.id === productId || p.slug === productId || p.handle === productId)
          : null;
        if (match) {
          populateProduct(match, storeId);
        }
      }
    } catch (_) {}
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadProduct);
  } else {
    loadProduct();
  }
})();