(function () {
  "use strict";

  // Universal privacy/consent runtime. There is intentionally NO
  // privacy-settings UI (no settings panel, no floating link) on buyer
  // surfaces. Consent behaviour is controlled from SuperAdmin
  // (/api/admin/privacy-settings) and applied silently everywhere this
  // script is injected: landing page, user dashboard, already-published
  // stores and future published stores.
  const STORAGE_KEY = "sellerhub_cookie_consent_v1";
  const FALLBACK_POLICY_VERSION = "2026-11";
  let policyVersion = FALLBACK_POLICY_VERSION;
  const state = {
    marketing: false,
    analytics: false,
    necessary: true,
  };

  function safeParse(value) {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return null;
    }
  }

  function resolveStoreId() {
    if (window.CURRENT_STORE_ID) return String(window.CURRENT_STORE_ID);
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("storeId") || params.get("store") || params.get("slug");
    if (fromQuery) return fromQuery;
    try {
      const keys = ["sellerhub_store_id", "currentStoreId", "storeId"];
      for (const key of keys) {
        const value = localStorage.getItem(key);
        if (value) return value;
      }
      const sellerSession = safeParse(localStorage.getItem("sellerhub_seller_session") || "");
      if (sellerSession && (sellerSession.store_id || sellerSession.storeId)) {
        return String(sellerSession.store_id || sellerSession.storeId);
      }
    } catch (_error) {
      // localStorage may be blocked
    }
    const match =
      window.location.pathname.match(/^\/(?:store|published)\/([^/]+)/) ||
      window.location.pathname.match(/^\/([^/]+)\//);
    return match ? decodeURIComponent(match[1]) : "store_artisan_01";
  }

  function resolveEmail() {
    try {
      const session =
        safeParse(localStorage.getItem("sellerhub_buyer_session") || "") ||
        safeParse(localStorage.getItem("sellerhub_customer_session") || "");
      const email =
        (session && (session.email || session.customerEmail)) ||
        localStorage.getItem("sellerhub_buyer_email") ||
        localStorage.getItem("buyerEmail") ||
        localStorage.getItem("customerEmail");
      if (email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return email;
    } catch (_error) {
      // ignore
    }
    return "";
  }

  function readChoice() {
    try {
      const saved = safeParse(localStorage.getItem(STORAGE_KEY) || "");
      if (saved && saved.policyVersion === policyVersion) return saved;
    } catch (_error) {
      // ignore
    }
    return null;
  }

  function writeChoice(choice) {
    const value = {
      necessary: true,
      marketing: Boolean(choice.marketing),
      analytics: Boolean(choice.analytics),
      policyVersion: policyVersion,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (_error) {
      // ignore storage failures
    }
    state.marketing = value.marketing;
    state.analytics = value.analytics;
    return value;
  }

  function persistToServer(choice) {
    const email = resolveEmail();
    if (!email) return Promise.resolve();
    return fetch("/api/compliance/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        storeId: resolveStoreId(),
        email: email,
        marketingConsent: Boolean(choice.marketing),
        analyticsConsent: Boolean(choice.analytics),
        necessaryConsent: true,
        source: "cookie_banner",
        policyVersion: policyVersion,
      }),
    }).catch(function () {
      return undefined;
    });
  }

  function applyConsent(choice) {
    const value = writeChoice(choice);
    void persistToServer(value);
    document.dispatchEvent(new CustomEvent("sellerhub:consent-changed", { detail: value }));
    return value;
  }

  function getConsent() {
    const saved = readChoice();
    if (saved) {
      state.marketing = Boolean(saved.marketing);
      state.analytics = Boolean(saved.analytics);
      return saved;
    }
    return { necessary: true, marketing: state.marketing, analytics: state.analytics, policyVersion: policyVersion };
  }

  function removeBanner() {
    const node = document.getElementById("sellerhub-cookie-banner");
    if (node) node.remove();
  }

  function renderBanner(config) {
    if (document.getElementById("sellerhub-cookie-banner")) return;

    const banner = document.createElement("div");
    banner.id = "sellerhub-cookie-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-live", "polite");
    banner.setAttribute("aria-label", "Cookie choices");
    banner.style.cssText =
      "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;max-width:960px;margin:0 auto;" +
      "background:#0f172a;color:#f8fafc;border:1px solid rgba(255,255,255,.18);border-radius:16px;" +
      "padding:16px 18px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:14px;" +
      "box-shadow:0 20px 50px rgba(0,0,0,.45);display:flex;flex-wrap:wrap;gap:12px;align-items:center;";

    const text = document.createElement("div");
    text.style.cssText = "flex:1 1 320px;line-height:1.5;";
    text.innerHTML =
      "<strong style=\"display:block;margin-bottom:4px;\"></strong><span></span>";
    text.querySelector("strong").textContent = config.bannerTitle || "Your privacy choices";
    text.querySelector("span").textContent =
      config.bannerText ||
      "We use necessary cookies to run the store. With your permission we also use analytics and marketing cookies.";

    const necessaryButton = document.createElement("button");
    necessaryButton.type = "button";
    necessaryButton.textContent = "Necessary only";
    necessaryButton.style.cssText =
      "cursor:pointer;border:1px solid rgba(255,255,255,.3);background:transparent;color:#f8fafc;" +
      "border-radius:10px;padding:10px 14px;font-weight:600;";

    const acceptButton = document.createElement("button");
    acceptButton.type = "button";
    acceptButton.textContent = "Accept all";
    acceptButton.style.cssText =
      "cursor:pointer;border:0;background:#10b981;color:#062014;border-radius:10px;" +
      "padding:10px 16px;font-weight:800;";

    necessaryButton.addEventListener("click", function () {
      applyConsent({ necessary: true, marketing: false, analytics: false });
      removeBanner();
    });

    acceptButton.addEventListener("click", function () {
      applyConsent({ necessary: true, marketing: true, analytics: true });
      removeBanner();
    });

    banner.appendChild(text);
    banner.appendChild(necessaryButton);
    banner.appendChild(acceptButton);
    document.body.appendChild(banner);
  }

  async function loadConfig() {
    try {
      const res = await fetch("/api/compliance/consent?config=1", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error("config unavailable");
      const data = await res.json();
      return data && data.config ? data.config : {};
    } catch (_error) {
      return {};
    }
  }

  window.SellerHubConsent = {
    get: getConsent,
    set: applyConsent,
    // Privacy-settings UI was removed from buyer surfaces; consent is
    // administered centrally in SuperAdmin. Kept as a no-op for compatibility.
    open: function () {
      return false;
    },
    hasConsent: function (category) {
      return Boolean(getConsent()[category]);
    },
  };

  async function init() {
    const config = await loadConfig();
    if (config.policyVersion) policyVersion = String(config.policyVersion);

    const saved = readChoice();
    if (saved) {
      state.marketing = Boolean(saved.marketing);
      state.analytics = Boolean(saved.analytics);
      return;
    }

    if (config.showBanner) {
      renderBanner(config);
      return;
    }

    // Admin-controlled silent default — no banner, no settings UI.
    applyConsent({
      necessary: true,
      marketing: Boolean(config.marketingConsent),
      analytics: Boolean(config.analyticsConsent),
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      void init();
    });
  } else {
    void init();
  }
})();
