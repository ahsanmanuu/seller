/**
 * SellerHub Universal Storefront Micro-Interaction Enhancer
 * Zero dependencies, deferred, respects prefers-reduced-motion.
 * Enhances sticky headers, subtle section reveals, and lazy-image decoding
 * without ever blocking cart, checkout, auth, or builder editing.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__shStorefrontPolishInit) return;
  window.__shStorefrontPolishInit = true;

  var reduced = false;
  try {
    reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (_) {}

  // 1. Sticky header frosted-glass elevation on scroll
  function bindHeaderScroll() {
    var hdr = document.querySelector('header[data-component-type="header"], [data-component-type="header"] > header, header.sticky, .sovereign-header');
    if (!hdr) return;
    var ticking = false;
    function sync() {
      hdr.classList.toggle('sh-header-scrolled', (window.scrollY || window.pageYOffset || 0) > 12);
      ticking = false;
    }
    sync();
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(sync);
      }
    }, { passive: true });
  }

  // 2. Smooth image decode fade-in
  function bindImages() {
    var imgs = document.querySelectorAll('main img[loading="lazy"]');
    imgs.forEach(function (img) {
      if (img.complete) return;
      img.classList.add('sh-img-loading');
      var done = function () {
        img.classList.remove('sh-img-loading');
        img.classList.add('sh-img-loaded');
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  }

  // 3. Gentle IntersectionObserver section reveal (never active in builder edit mode)
  function bindReveals() {
    if (reduced || !('IntersectionObserver' in window)) return;
    if (document.querySelector('[data-sovereign-editor-ui]')) return;
    var targets = document.querySelectorAll(
      'main [data-component-type="product-grid"], main [data-component-type="collection-list"], main [data-component-type="image-with-text"], main [data-component-type="testimonials"], main [data-component-type="faq"], main [data-component-type="contact-form"]'
    );
    if (!targets.length) return;

    var vh = window.innerHeight || 800;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('sh-in');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

    targets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.92) return; // Keep above-the-fold content instantly visible
      el.classList.add('sh-reveal-ready');
      obs.observe(el);
    });

    // Hard safety net: never leave any section faded out after 1.6s
    setTimeout(function () {
      document.querySelectorAll('.sh-reveal-ready:not(.sh-in)').forEach(function (el) {
        el.classList.add('sh-in');
      });
    }, 1600);
  }

  // 4. Lightweight privacy-safe storefront analytics beacon (skips Builder)
  function resolveStoreSlug() {
    var meta = document.querySelector('meta[name="store-slug"]');
    var slug = meta && meta.getAttribute('content') ? meta.getAttribute('content').trim() : '';
    if (!slug) {
      var parts = String(window.location.pathname || '').split('/').filter(Boolean);
      if (parts.length > 1 && parts[0] === 'published') slug = parts[1];
    }
    return slug;
  }

  function sendTrackEvent(eventType, extra) {
    try {
      if (document.querySelector('[data-sovereign-editor-ui]')) return;
      var slug = resolveStoreSlug();
      if (!slug) return;
      var payload = Object.assign({
        storeId: slug,
        eventType: eventType,
        path: String(window.location.pathname || '/'),
        referrer: document.referrer || '',
      }, extra || {});
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/storefront/track', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/storefront/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
      }
    } catch (_) {}
  }

  function trackStorefrontView() {
    try {
      if (document.querySelector('[data-sovereign-editor-ui]')) return;
      var slug = resolveStoreSlug();
      if (!slug) return;
      var p = String(window.location.pathname || '/');
      var key = 'sh_pv_' + slug + '_' + p;
      var lastTs = Number(sessionStorage.getItem(key) || 0);
      if (lastTs && Date.now() - lastTs < 30 * 60 * 1000) return;
      sessionStorage.setItem(key, String(Date.now()));
      sendTrackEvent(/product\.html/i.test(p) ? 'product_view' : (/checkout\.html/i.test(p) ? 'checkout_start' : 'page_view'));
    } catch (_) {}
  }

  function bindFunnelTracking() {
    if (document.querySelector('[data-sovereign-editor-ui]')) return;
    document.addEventListener('click', function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest('button, a, [role="button"]') : null;
      if (!target) return;
      var txt = String(target.textContent || '').trim().toLowerCase();
      var idCls = String((target.id || '') + ' ' + (target.className || '')).toLowerCase();
      var href = String(target.getAttribute('href') || '').toLowerCase();
      if (/add[\s_-]*to[\s_-]*cart|buy[\s_-]*now/.test(txt) || /add-to-cart|addtocart/.test(idCls)) {
        sendTrackEvent('add_to_cart', { productId: target.getAttribute('data-product-id') || undefined });
      } else if (/wishlist|save for later/.test(txt) || /wishlist-btn|add-wishlist/.test(idCls)) {
        sendTrackEvent('wishlist_add', { productId: target.getAttribute('data-product-id') || undefined });
      } else if (/checkout\.html/.test(href) || /proceed to checkout|go to checkout/.test(txt)) {
        sendTrackEvent('checkout_start');
      }
    }, { passive: true, capture: true });
  }

  function boot() {
    bindHeaderScroll();
    bindImages();
    bindReveals();
    trackStorefrontView();
    bindFunnelTracking();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
