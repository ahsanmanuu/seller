/**
 * SellerHub Universal Motion Engine (10 Tactile Micro-Interactions)
 * Works seamlessly across SuperAdmin, Seller, Buyer, Published & Future Stores.
 * Live-configured via window.__SH_MOTION_CONFIG__ & Seller Builder Motion Studio.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.SellerHubMotion) return;

  var DEFAULT_CONFIG = {
    enabled: true,
    preset: 'snappy',
    intensity: 1.0,
    speedMultiplier: 1.0,
    holdDurationMs: 900,
    magneticStrengthPx: 8,
    tiltMaxDeg: 6,
    heartColor: '#f43f5e',
    respectReducedMotion: true,
    effects: {
      toggleSquash: true,
      holdToConfirm: true,
      magneticButtons: true,
      tapPillGlide: true,
      skeletonHandoff: true,
      buttonToProgress: true,
      originAwareMenus: true,
      searchExpand: true,
      velocityTilt: true,
      liquidHearts: true,
    },
  };

  var cfg = mergeConfig(DEFAULT_CONFIG, window.__SH_MOTION_CONFIG__ || {});
  var lastOrigin = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  var prefersReduced = false;
  try {
    prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (_) {}

  function mergeConfig(base, next) {
    var src = next && typeof next === 'object' ? next : {};
    return {
      enabled: src.enabled !== false,
      preset: src.preset || base.preset,
      intensity: Number(src.intensity) > 0 ? Number(src.intensity) : base.intensity,
      speedMultiplier: Number(src.speedMultiplier) > 0 ? Number(src.speedMultiplier) : base.speedMultiplier,
      holdDurationMs: Number(src.holdDurationMs) >= 300 ? Number(src.holdDurationMs) : base.holdDurationMs,
      magneticStrengthPx: Number(src.magneticStrengthPx) >= 0 ? Number(src.magneticStrengthPx) : base.magneticStrengthPx,
      tiltMaxDeg: Number(src.tiltMaxDeg) >= 0 ? Number(src.tiltMaxDeg) : base.tiltMaxDeg,
      heartColor: typeof src.heartColor === 'string' && /^#[0-9a-f]{3,8}$/i.test(src.heartColor) ? src.heartColor : base.heartColor,
      respectReducedMotion: src.respectReducedMotion !== false,
      effects: Object.assign({}, base.effects, src.effects || {}),
    };
  }

  function isActive(effectKey) {
    if (!cfg.enabled) return false;
    if (cfg.respectReducedMotion && prefersReduced) return false;
    return !effectKey || cfg.effects[effectKey] !== false;
  }

  function applyConfig(nextConfig) {
    cfg = mergeConfig(cfg, nextConfig);
    window.__SH_MOTION_CONFIG__ = cfg;
    var root = document.documentElement;
    if (!root) return cfg;
    root.style.setProperty('--sh-motion-intensity', String(cfg.intensity));
    root.style.setProperty('--sh-motion-speed', String(cfg.speedMultiplier));
    root.style.setProperty('--sh-motion-hold-ms', cfg.holdDurationMs + 'ms');
    root.style.setProperty('--sh-motion-heart-color', cfg.heartColor);
    root.setAttribute('data-sh-motion', cfg.enabled ? 'on' : 'off');
    root.setAttribute('data-sh-motion-preset', cfg.preset);
    if (!cfg.respectReducedMotion) root.setAttribute('data-sh-ignore-reduced-motion', '1');
    else root.removeAttribute('data-sh-ignore-reduced-motion');

    var attrMap = {
      toggleSquash: 'data-sh-fx-toggle-squash',
      holdToConfirm: 'data-sh-fx-hold-confirm',
      magneticButtons: 'data-sh-fx-magnetic',
      tapPillGlide: 'data-sh-fx-pill-glide',
      skeletonHandoff: 'data-sh-fx-skeleton-handoff',
      buttonToProgress: 'data-sh-fx-btn-progress',
      originAwareMenus: 'data-sh-fx-origin-menus',
      searchExpand: 'data-sh-fx-search-expand',
      velocityTilt: 'data-sh-fx-velocity-tilt',
      liquidHearts: 'data-sh-fx-liquid-hearts',
    };
    Object.keys(attrMap).forEach(function (k) {
      root.setAttribute(attrMap[k], isActive(k) ? 'on' : 'off');
    });
    return cfg;
  }

  applyConfig(cfg);

  // Record last click coordinates for 7. ORIGIN-AWARE MENUS
  document.addEventListener('pointerdown', function (e) {
    lastOrigin = { x: e.clientX, y: e.clientY };
  }, true);

  // 1. TOGGLE SQUASH
  document.addEventListener('change', function (e) {
    if (!isActive('toggleSquash')) return;
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    if (el.matches('input[type="checkbox"], [role="switch"], .sh-toggle')) {
      el.classList.remove('sh-squashed');
      void el.offsetWidth;
      el.classList.add('sh-squashed');
      setTimeout(function () { el.classList.remove('sh-squashed'); }, 450);
    }
  }, true);

  // 2. HOLD TO CONFIRM (opt-in via [data-hold-confirm]; prevents accidental destructive clicks)
  var activeHoldTimer = null;
  var activeHoldEl = null;
  function cancelHold() {
    if (activeHoldTimer) { clearTimeout(activeHoldTimer); activeHoldTimer = null; }
    if (activeHoldEl) {
      activeHoldEl.classList.remove('sh-holding');
      activeHoldEl = null;
    }
  }
  document.addEventListener('pointerdown', function (e) {
    if (!isActive('holdToConfirm')) return;
    var btn = e.target && e.target.closest ? e.target.closest('[data-hold-confirm]') : null;
    if (!btn || btn.dataset.holdConfirmed === '1') return;
    cancelHold();
    activeHoldEl = btn;
    btn.classList.add('sh-holding');
    var ms = Number(btn.dataset.holdMs) || cfg.holdDurationMs;
    btn.style.setProperty('--sh-motion-hold-ms', ms + 'ms');
    activeHoldTimer = setTimeout(function () {
      activeHoldTimer = null;
      btn.classList.remove('sh-holding');
      btn.classList.add('sh-hold-done');
      btn.dataset.holdConfirmed = '1';
      setTimeout(function () { btn.classList.remove('sh-hold-done'); }, 220);
      btn.dispatchEvent(new CustomEvent('sh:hold-confirmed', { bubbles: true }));
      if (btn.dataset.holdAutoClick !== '0') {
        try { btn.click(); } catch (_) {}
      }
      setTimeout(function () { delete btn.dataset.holdConfirmed; }, 60);
      activeHoldEl = null;
    }, ms);
  }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    document.addEventListener(ev, cancelHold, true);
  });
  document.addEventListener('click', function (e) {
    if (!isActive('holdToConfirm')) return;
    var btn = e.target && e.target.closest ? e.target.closest('[data-hold-confirm]') : null;
    if (!btn || btn.dataset.holdConfirmed === '1') return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // 3. MAGNETIC BUTTONS & 9. VELOCITY TILT (desktop pointer hover only, rAF-throttled)
  var isCoarsePointer = false;
  try { isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (_) {}

  var lastMoveRaf = 0;
  var lastPointer = { x: 0, y: 0, vx: 0, vy: 0 };
  if (!isCoarsePointer) {
    var activeMag = null;
    var activeTilt = null;
    document.addEventListener('pointermove', function (e) {
      var nowX = e.clientX;
      var nowY = e.clientY;
      lastPointer.vx = nowX - lastPointer.x;
      lastPointer.vy = nowY - lastPointer.y;
      lastPointer.x = nowX;
      lastPointer.y = nowY;
      if (lastMoveRaf) return;
      lastMoveRaf = requestAnimationFrame(function () {
        lastMoveRaf = 0;
        var target = document.elementFromPoint(lastPointer.x, lastPointer.y);

        // Magnetic pull
        var mag = isActive('magneticButtons') && target && target.closest
          ? target.closest('[data-magnetic], .sh-magnetic')
          : null;
        if (activeMag && activeMag !== mag) {
          activeMag.style.transform = '';
          activeMag = null;
        }
        if (mag) {
          var rect = mag.getBoundingClientRect();
          var dx = (lastPointer.x - (rect.left + rect.width / 2)) / (rect.width / 2 || 1);
          var dy = (lastPointer.y - (rect.top + rect.height / 2)) / (rect.height / 2 || 1);
          var maxPx = cfg.magneticStrengthPx * cfg.intensity;
          mag.style.transform = 'translate3d(' + (dx * maxPx).toFixed(1) + 'px,' + (dy * maxPx).toFixed(1) + 'px,0)';
          activeMag = mag;
        }

        // Velocity 3D tilt
        var tilt = isActive('velocityTilt') && target && target.closest
          ? target.closest('[data-tilt], .sh-tilt-card')
          : null;
        if (activeTilt && activeTilt !== tilt) {
          activeTilt.style.transform = '';
          activeTilt = null;
        }
        if (tilt) {
          var tr = tilt.getBoundingClientRect();
          var rxNorm = (lastPointer.y - (tr.top + tr.height / 2)) / (tr.height / 2 || 1);
          var ryNorm = (lastPointer.x - (tr.left + tr.width / 2)) / (tr.width / 2 || 1);
          var maxDeg = cfg.tiltMaxDeg * cfg.intensity;
          var velBoost = Math.min(2.5, Math.hypot(lastPointer.vx, lastPointer.vy) * 0.06);
          var rotX = (-rxNorm * maxDeg - Math.sign(lastPointer.vy) * velBoost * 0.4).toFixed(2);
          var rotY = (ryNorm * maxDeg + Math.sign(lastPointer.vx) * velBoost * 0.4).toFixed(2);
          tilt.style.transform = 'perspective(900px) rotateX(' + rotX + 'deg) rotateY(' + rotY + 'deg)';
          activeTilt = tilt;
        }
      });
    }, { passive: true });
  }

  // 4. TAP PILL GLIDE
  function glidePillTo(container, activeEl) {
    if (!isActive('tapPillGlide') || !container || !activeEl) return;
    var pill = container.querySelector(':scope > .sh-glide-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'sh-glide-pill';
      pill.setAttribute('aria-hidden', 'true');
      container.insertBefore(pill, container.firstChild);
    }
    var cr = container.getBoundingClientRect();
    var ar = activeEl.getBoundingClientRect();
    pill.style.width = ar.width + 'px';
    pill.style.height = ar.height + 'px';
    pill.style.transform = 'translate3d(' + (ar.left - cr.left + container.scrollLeft) + 'px,' + (ar.top - cr.top + container.scrollTop) + 'px,0)';
  }
  document.addEventListener('click', function (e) {
    if (!isActive('tapPillGlide')) return;
    var btn = e.target && e.target.closest ? e.target.closest('[data-pill-glide] > button, [data-pill-glide] > a') : null;
    if (!btn) return;
    glidePillTo(btn.parentElement, btn);
  }, true);

  // 5. SKELETON HANDOFF helper
  function handoff(el, htmlOrNode) {
    if (!el) return;
    if (typeof htmlOrNode === 'string') el.innerHTML = htmlOrNode;
    else if (htmlOrNode) { el.innerHTML = ''; el.appendChild(htmlOrNode); }
    if (!isActive('skeletonHandoff')) return;
    el.classList.remove('sh-handoff-in');
    void el.offsetWidth;
    el.classList.add('sh-handoff-in');
  }

  // 6. BUTTON TO PROGRESS helper (auto-restores cleanly)
  function runWithButtonProgress(btn, promiseOrFn) {
    if (!btn) return Promise.resolve(typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn);
    if (isActive('buttonToProgress')) {
      btn.classList.add('sh-btn-loading');
      btn.disabled = true;
    }
    var done = function () {
      btn.classList.remove('sh-btn-loading');
      btn.disabled = false;
    };
    return Promise.resolve()
      .then(function () { return typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn; })
      .then(function (r) { done(); return r; }, function (err) { done(); throw err; });
  }

  // 7. ORIGIN-AWARE MENUS helper
  function openOriginMenu(menuEl, triggerEl) {
    if (!menuEl) return;
    var ox = lastOrigin.x;
    var oy = lastOrigin.y;
    if (triggerEl && triggerEl.getBoundingClientRect) {
      var tr = triggerEl.getBoundingClientRect();
      ox = tr.left + tr.width / 2;
      oy = tr.top + tr.height / 2;
    }
    var mr = menuEl.getBoundingClientRect();
    var relX = mr.width > 0 ? Math.max(0, Math.min(100, ((ox - mr.left) / mr.width) * 100)) : 50;
    var relY = mr.height > 0 ? Math.max(0, Math.min(100, ((oy - mr.top) / mr.height) * 100)) : 0;
    menuEl.style.setProperty('--sh-origin-x', relX.toFixed(1) + '%');
    menuEl.style.setProperty('--sh-origin-y', relY.toFixed(1) + '%');
    if (isActive('originAwareMenus')) {
      menuEl.classList.remove('sh-origin-open');
      void menuEl.offsetWidth;
      menuEl.classList.add('sh-origin-open');
    }
  }

  // 10. LIQUID HEARTS — burst droplets on wishlist / like / upvote heart buttons
  function burstLiquidHearts(el, clientX, clientY) {
    if (!isActive('liquidHearts')) return;
    var x = clientX;
    var y = clientY;
    if (el && el.getBoundingClientRect && (x == null || y == null)) {
      var r = el.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
    if (el) {
      el.classList.remove('sh-heart-pop');
      void el.offsetWidth;
      el.classList.add('sh-heart-pop');
      setTimeout(function () { el.classList.remove('sh-heart-pop'); }, 520);
    }
    var count = Math.round(7 * Math.min(1.5, cfg.intensity));
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
      var dist = (22 + Math.random() * 24) * cfg.intensity;
      var p = document.createElement('span');
      p.className = 'sh-heart-particle';
      p.style.left = x + 'px';
      p.style.top = y + 'px';
      p.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(angle) * dist - 8).toFixed(1) + 'px');
      document.body.appendChild(p);
      (function (node) {
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 620);
      })(p);
    }
  }

  document.addEventListener('click', function (e) {
    if (!isActive('liquidHearts')) return;
    var heart = e.target && e.target.closest
      ? e.target.closest('[data-liquid-heart], .wishlist-btn, .heart-btn, button[onclick*="voteStore"], button[onclick*="Wishlist"], button[onclick*="wishlist"]')
      : null;
    if (!heart) return;
    burstLiquidHearts(heart, e.clientX || undefined, e.clientY || undefined);
  }, true);

  // Sync live motion config from Builder preview postMessage or realtime updates
  window.addEventListener('message', function (ev) {
    if (ev && ev.origin === window.location.origin && ev.data && ev.data.type === 'sellerhub-motion-config') {
      applyConfig(ev.data.config || {});
    }
  });

  // Load store-specific motion settings automatically on published storefronts
  function loadPublishedMotionConfig() {
    if (location.pathname.indexOf('/published/') === 0 || !/^\/(admin|seller|builder)/.test(location.pathname)) {
      if (window.__SH_MOTION_CONFIG__ && window.__SH_MOTION_CONFIG__.updatedAt) return;
      var m = location.pathname.match(/^\/published\/([^/]+)/);
      if (m && m[1]) {
        fetch('/published/' + encodeURIComponent(m[1]) + '/data/motion.json', { cache: 'default' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) { if (data) applyConfig(data); })
          .catch(function () {});
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadPublishedMotionConfig);
  else loadPublishedMotionConfig();

  // Initialize active pills on load
  function initGlidePills() {
    document.querySelectorAll('[data-pill-glide]').forEach(function (wrap) {
      var act = wrap.querySelector('.active, [aria-selected="true"], [data-active="true"]');
      if (act) glidePillTo(wrap, act);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGlidePills);
  else initGlidePills();

  window.SellerHubMotion = {
    applyConfig: applyConfig,
    getConfig: function () { return cfg; },
    burstHearts: burstLiquidHearts,
    glidePillTo: glidePillTo,
    openOriginMenu: openOriginMenu,
    handoff: handoff,
    withProgress: runWithButtonProgress,
  };
})();
