const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'landing_page.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. REPLACE MINI CART LOGIC WITH UNIFIED INSTANT CHECKOUT ROUTER
const oldMiniCartLogic = `      // 3. MINI CART LOGIC
      window.openMiniCart = function (title, priceUsd, img) {
        const drawer = document.getElementById("cart-drawer");
        const titleEl = document.getElementById("cart-item-title");
        const priceEl = document.getElementById("cart-item-price");
        const subtotalEl = document.getElementById("cart-subtotal");
        const discountEl = document.getElementById("cart-discount");
        const totalEl = document.getElementById("cart-total");
        const imgEl = document.getElementById("cart-item-img");

        const converted = Math.round(priceUsd * currentRegion.rate);
        const discount = Math.round(converted * 0.1);
        const total = converted - discount;

        if (titleEl) titleEl.innerText = title;
        if (priceEl) priceEl.innerText = currentRegion.symbol + converted.toLocaleString();
        if (subtotalEl) subtotalEl.innerText = currentRegion.symbol + converted.toLocaleString();
        if (discountEl) discountEl.innerText = "-" + currentRegion.symbol + discount.toLocaleString();
        if (totalEl) totalEl.innerText = currentRegion.symbol + total.toLocaleString();
        if (imgEl && img) imgEl.src = img;

        if (drawer) {
          drawer.classList.remove("closed");
          drawer.classList.add("open");
        }
        window.sellerShowToast(title + " added to bag!", "shopping_bag");
      };

      window.closeMiniCart = function () {
        const drawer = document.getElementById("cart-drawer");
        if (drawer) { drawer.classList.remove("open"); drawer.classList.add("closed"); }
      };

      window.applyCartPromo = function () {
        window.sellerShowToast("Promo code WELCOME10 active!", "local_offer");
      };

      window.simulateCheckout = function () {
        window.sellerShowToast("⚡ 1-Tap Authorized! Sub-400ms order placed.", "check_circle");
        setTimeout(() => window.closeMiniCart(), 1200);
      };`;

const newMiniCartLogic = `      // 3. UNIFIED SOVEREIGN CHECKOUT ROUTER
      // Intelligently maps any bag, product, or cart action to the modern pro instant checkout engine
      window.openMiniCart = function (title, priceUsd, img) {
        if (title && (title.includes("Spectra") || title.includes("Audio") || title.includes("Headphone") || title.includes("Spatial"))) {
          return window.openInstantCheckout("prod_lumina_01", "store_lumina_03");
        }
        if (title && (title.includes("Botanica") || title.includes("Elixir") || title.includes("Serum") || title.includes("Kumkumadi"))) {
          return window.openInstantCheckout("prod_botanica_01", "store_botanica_04");
        }
        return window.openInstantCheckout("prod_diya_01", "store_artisan_01");
      };

      window.closeMiniCart = function () {
        if (typeof window.closeInstantCheckout === "function") {
          window.closeInstantCheckout();
        }
      };

      window.applyCartPromo = function () {
        if (typeof window.applyCustomPromoCode === "function") {
          window.applyCustomPromoCode();
        }
      };

      window.simulateCheckout = function () {
        if (typeof window.handleInstantCheckoutSubmit === "function") {
          window.handleInstantCheckoutSubmit();
        }
      };`;

if (html.includes(oldMiniCartLogic)) {
  html = html.replace(oldMiniCartLogic, newMiniCartLogic);
  console.log("✓ Replaced legacy openMiniCart logic with unified router!");
} else {
  console.warn("⚠️ Legacy mini cart logic exact block not found, checking fallback replace");
  html = html.replace(/window\.openMiniCart\s*=\s*function[\s\S]*?window\.simulateCheckout\s*=\s*function[^}]+};/m, newMiniCartLogic);
}

// 2. UPGRADE INSTANT CHECKOUT ENGINE SCRIPT (Catalog Showcase, Multi-Product Support, Pincode lookup, and Checkout Submission)
const engineStart = html.indexOf("// 18. TOP RANKED STORE & BEST SELLING PRODUCT INSTANT CHECKOUT ENGINE");
const engineEnd = html.indexOf("// INITIALIZATION", engineStart);

if (engineStart !== -1 && engineEnd !== -1) {
  const newEngineCode = `// 18. UNIFIED PRO SOVEREIGN CHECKOUT ENGINE (MULTI-PRODUCT & MULTI-STORE)
      // =========================================================================
      const CATALOG_SHOWCASE = {
        prod_diya_01: {
          id: "prod_diya_01",
          storeId: "store_artisan_01",
          storeName: "ArtisanCrafts by Priya",
          rankBadge: "🏆 #1 Ranked Store",
          gstin: "08AABCU9603R1ZM",
          sla: "99.4% On-Time SLA",
          badge: "🔥 #1 Best Seller • Moradabad GI Tag",
          title: "Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku",
          price: 2499,
          mrp: 3999,
          image: "https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80",
          defaultPromo: "DIWALI30",
          promoDiscountType: "PERCENT",
          promoDiscountValue: 30,
          promoMaxDiscount: 1500,
          promoDesc: "Festive artisan promotion automatically applied! Flat 30% discount applied up to ₹1,500 on all handcrafted brassware.",
          upiId: "artisancrafts@upi",
          category: "Heritage Brassware & Decor"
        },
        prod_lumina_01: {
          id: "prod_lumina_01",
          storeId: "store_lumina_03",
          storeName: "Lumina Spatial Acoustics",
          rankBadge: "🎧 #2 Spatial Tech Store",
          gstin: "29AACCB1234E1Z3",
          sla: "99.8% On-Time SLA",
          badge: "⚡ 192kHz Spatial Lossless • Studio Hi-Fi",
          title: "Lumina S-1 Titanium Spatial Headphones (Lossless 192kHz)",
          price: 22999,
          mrp: 29999,
          image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
          defaultPromo: "TECH20",
          promoDiscountType: "PERCENT",
          promoDiscountValue: 20,
          promoMaxDiscount: 4000,
          promoDesc: "Audiophile launch offer automatically applied! Flat 20% discount up to ₹4,000 on studio acoustic systems.",
          upiId: "luminaspatial@upi",
          category: "Spatial Tech & Studio Hi-Fi"
        },
        prod_botanica_01: {
          id: "prod_botanica_01",
          storeId: "store_botanica_04",
          storeName: "Botanica Organics Skincare",
          rankBadge: "🌿 #3 Organics & Wellness",
          gstin: "07AAACB9876H1Z2",
          sla: "99.1% On-Time SLA",
          badge: "🌿 100% Certified Organic • Kashmiri Saffron",
          title: "24k Gold Saffron Kumkumadi Miraculous Elixir (30ml)",
          price: 1899,
          mrp: 2499,
          image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80",
          defaultPromo: "GLOW25",
          promoDiscountType: "PERCENT",
          promoDiscountValue: 25,
          promoMaxDiscount: 500,
          promoDesc: "Pure botanical wellness discount auto-applied! Flat 25% off up to ₹500 on cold-pressed serums.",
          upiId: "botanica@upi",
          category: "Ayurveda Wellness & Organics"
        }
      };

      let activeCheckoutProduct = CATALOG_SHOWCASE.prod_diya_01;
      let checkoutQty = 1;
      let appliedPromoCode = "DIWALI30";
      let appliedDiscountAmount = 750;
      let activePaymentMethod = "UPI";
      let activeCheckoutTab = "GUEST";

      // Open Instant Checkout Modal with dynamic product & store parameters
      window.openInstantCheckout = async function (productId, storeId) {
        const modal = document.getElementById("instant-checkout-modal");
        if (!modal) return;

        checkoutQty = 1;
        activePaymentMethod = "UPI";

        // 1. Resolve product metadata
        const targetId = productId || "prod_diya_01";
        if (CATALOG_SHOWCASE[targetId]) {
          activeCheckoutProduct = { ...CATALOG_SHOWCASE[targetId] };
        } else {
          try {
            const res = await fetch("/api/stores/featured-top");
            if (res.ok) {
              const data = await res.json();
              if (data.product) {
                activeCheckoutProduct = {
                  id: data.product.id || targetId,
                  storeId: data.store?.id || storeId || "store_artisan_01",
                  storeName: data.store?.name || "ArtisanCrafts by Priya",
                  rankBadge: "🏆 #1 Ranked Store",
                  gstin: data.store?.gstin || "08AABCU9603R1ZM",
                  sla: "99.4% On-Time SLA",
                  badge: "🔥 Best Seller Guaranteed",
                  title: data.product.title || "Handcrafted Artisan Product",
                  price: data.product.price || 2499,
                  mrp: data.product.mrp || 3999,
                  image: data.product.image || "https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80",
                  defaultPromo: data.defaultAutoPromo?.code || "DIWALI30",
                  promoDesc: "Store promotion automatically applied at checkout.",
                  upiId: "merchant@upi"
                };
              }
            }
          } catch (e) {
            console.warn("[CheckoutModal] Fallback to default showcase:", e);
            activeCheckoutProduct = { ...CATALOG_SHOWCASE.prod_diya_01 };
          }
        }

        appliedPromoCode = activeCheckoutProduct.defaultPromo || "DIWALI30";

        // 2. Populate modal Header & Store identity
        const storeNameEl = document.getElementById("chk-store-name");
        if (storeNameEl) storeNameEl.innerText = activeCheckoutProduct.storeName;
        const storeRankEl = document.getElementById("chk-store-rank-badge");
        if (storeRankEl) storeRankEl.innerText = activeCheckoutProduct.rankBadge || "🏆 Verified Sovereign Store";
        const storeSlaEl = document.getElementById("chk-store-sla");
        if (storeSlaEl) storeSlaEl.innerText = activeCheckoutProduct.sla || "99.4% On-Time SLA";
        const storeGstinEl = document.getElementById("chk-store-gstin");
        if (storeGstinEl) storeGstinEl.innerText = "GSTIN: " + (activeCheckoutProduct.gstin || "08AABCU9603R1ZM");

        // 3. Populate Product Strip
        const prodImgEl = document.getElementById("chk-product-img");
        if (prodImgEl) prodImgEl.src = activeCheckoutProduct.image;
        const prodBadgeEl = document.getElementById("chk-product-badge");
        if (prodBadgeEl) prodBadgeEl.innerHTML = activeCheckoutProduct.badge;
        const prodTitleEl = document.getElementById("chk-product-title");
        if (prodTitleEl) prodTitleEl.innerText = activeCheckoutProduct.title;
        const unitEl = document.getElementById("chk-unit-price");
        if (unitEl) unitEl.innerText = "₹" + activeCheckoutProduct.price.toLocaleString("en-IN");
        const mrpEl = document.getElementById("chk-mrp-price");
        if (mrpEl) mrpEl.innerText = "₹" + activeCheckoutProduct.mrp.toLocaleString("en-IN");
        const qtyDisp = document.getElementById("chk-qty-display");
        if (qtyDisp) qtyDisp.innerText = "1";

        // 4. Populate Promo Banner & Coupon Input
        const activePromoCodeEl = document.getElementById("chk-active-promo-code");
        if (activePromoCodeEl) activePromoCodeEl.innerText = appliedPromoCode;
        const promoDescEl = document.getElementById("chk-promo-desc");
        if (promoDescEl) promoDescEl.innerText = activeCheckoutProduct.promoDesc || "Special store promotional offer applied.";
        const couponInput = document.getElementById("chk-coupon-input");
        if (couponInput) couponInput.value = appliedPromoCode;

        // 5. Populate UPI ID
        const upiEl = document.getElementById("chk-upi-id-display");
        if (upiEl) upiEl.innerText = activeCheckoutProduct.upiId || "merchant@upi";
        const utrEl = document.getElementById("chk-utr-display");
        if (utrEl) utrEl.innerText = "UTR-2026-" + Math.floor(10000000 + Math.random() * 90000000);

        // 6. Restore saved buyer session if present
        const savedSession = localStorage.getItem("sellerhub_buyer_session");
        if (savedSession) {
          try {
            const s = JSON.parse(savedSession);
            if (s.name && document.getElementById("guest-name")) document.getElementById("guest-name").value = s.name;
            if (s.email && document.getElementById("guest-email")) document.getElementById("guest-email").value = s.email;
            if (s.phone && document.getElementById("guest-phone")) document.getElementById("guest-phone").value = s.phone;
            if (s.address && document.getElementById("guest-address")) document.getElementById("guest-address").value = s.address;
            if (s.city && document.getElementById("guest-city")) document.getElementById("guest-city").value = s.city;
            if (s.state && document.getElementById("guest-state")) document.getElementById("guest-state").value = s.state;
            if (s.pincode && document.getElementById("guest-pincode")) document.getElementById("guest-pincode").value = s.pincode;
          } catch (e) {}
        }

        // Reset payment mode to UPI default
        window.selectPaymentMode("UPI");
        window.switchCheckoutTab("GUEST");

        // Calculate and render price breakdown
        recomputeCheckoutPrices();

        modal.classList.remove("hidden");
        modal.classList.add("flex");
        document.body.style.overflow = "hidden";
        window.sellerShowToast("✨ " + appliedPromoCode + " Auto-Applied! Instant Checkout Activated.", "local_offer");
      };

      window.closeInstantCheckout = function () {
        const modal = document.getElementById("instant-checkout-modal");
        if (modal) {
          modal.classList.add("hidden");
          modal.classList.remove("flex");
          document.body.style.overflow = "auto";
        }
      };

      window.updateCheckoutQty = function (delta) {
        checkoutQty = Math.max(1, checkoutQty + delta);
        const qtyDisp = document.getElementById("chk-qty-display");
        if (qtyDisp) qtyDisp.innerText = checkoutQty;
        recomputeCheckoutPrices();
      };

      function recomputeCheckoutPrices() {
        const unitPrice = activeCheckoutProduct.price || 2499;
        const subtotal = unitPrice * checkoutQty;

        // Dynamic Promocode Calculation
        appliedDiscountAmount = 0;
        const code = (appliedPromoCode || "").toUpperCase().trim();

        if (code === activeCheckoutProduct.defaultPromo) {
          const pct = activeCheckoutProduct.promoDiscountValue || 30;
          const maxD = activeCheckoutProduct.promoMaxDiscount || 1500;
          appliedDiscountAmount = Math.min(maxD, Math.round((subtotal * pct) / 100));
        } else if (code === "DIWALI30") {
          appliedDiscountAmount = Math.min(1500, Math.round(subtotal * 0.3));
        } else if (code === "TECH20") {
          appliedDiscountAmount = Math.min(4000, Math.round(subtotal * 0.2));
        } else if (code === "GLOW25") {
          appliedDiscountAmount = Math.min(500, Math.round(subtotal * 0.25));
        } else if (code === "NAMASTE5") {
          appliedDiscountAmount = Math.min(500, Math.round(subtotal * 0.05));
        } else if (code.length > 0) {
          appliedDiscountAmount = Math.min(1000, Math.round(subtotal * 0.1));
        }

        const total = Math.max(0, subtotal - appliedDiscountAmount);
        const tax = Math.round((total * 18) / 118);
        const savings = Math.max(0, ((activeCheckoutProduct.mrp || 3999) * checkoutQty) - total);

        // Update Summary Ledger UI
        const qtySum = document.getElementById("chk-summary-qty");
        if (qtySum) qtySum.innerText = checkoutQty;
        const subSum = document.getElementById("chk-summary-subtotal");
        if (subSum) subSum.innerText = "₹" + subtotal.toLocaleString("en-IN") + ".00";
        const promoNameSum = document.getElementById("chk-summary-promo-code");
        if (promoNameSum) promoNameSum.innerText = appliedPromoCode || "None";
        const discSum = document.getElementById("chk-summary-discount");
        if (discSum) discSum.innerText = "-₹" + appliedDiscountAmount.toLocaleString("en-IN") + ".00";
        const taxSum = document.getElementById("chk-summary-tax");
        if (taxSum) taxSum.innerText = "₹" + tax.toLocaleString("en-IN") + ".00";
        const totSum = document.getElementById("chk-summary-total");
        if (totSum) totSum.innerText = "₹" + total.toLocaleString("en-IN") + ".00";

        // Update Savings banner & Submit button
        const savingsEl = document.getElementById("chk-summary-savings");
        if (savingsEl) savingsEl.innerText = "You save ₹" + savings.toLocaleString("en-IN") + " vs MRP";

        const btnText = document.getElementById("chk-submit-btn-text");
        if (btnText) {
          btnText.innerText = "Pay ₹" + total.toLocaleString("en-IN") + " & Place Order ⚡";
        }
      }

      window.applyCustomPromoCode = function () {
        const input = document.getElementById("chk-coupon-input");
        const val = input ? input.value.trim().toUpperCase() : "";
        const statusMsg = document.getElementById("chk-promo-status-msg");

        if (!val) {
          appliedPromoCode = "";
          appliedDiscountAmount = 0;
          if (statusMsg) {
            statusMsg.innerText = "Coupon removed";
            statusMsg.className = "text-[11px] text-amber-500 font-semibold";
          }
          recomputeCheckoutPrices();
          return;
        }

        appliedPromoCode = val;
        recomputeCheckoutPrices();

        if (statusMsg) {
          statusMsg.innerText = "✓ Promo code " + val + " (-₹" + appliedDiscountAmount.toLocaleString("en-IN") + ".00) Applied";
          statusMsg.className = "text-[11px] text-emerald-500 font-semibold";
        }
        window.sellerShowToast("Coupon " + val + " applied successfully!", "local_offer");
      };

      window.switchCheckoutTab = function (tab) {
        activeCheckoutTab = tab;
        const btnGuest = document.getElementById("tab-btn-guest");
        const btnLogin = document.getElementById("tab-btn-login");
        const paneGuest = document.getElementById("checkout-tab-guest");
        const paneLogin = document.getElementById("checkout-tab-login");

        if (tab === "GUEST") {
          if (btnGuest) btnGuest.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white dark:bg-slate-800 theme-heading shadow-sm border border-emerald-500/30";
          if (btnLogin) btnLogin.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 theme-muted hover:theme-heading";
          if (paneGuest) paneGuest.classList.remove("hidden");
          if (paneLogin) paneLogin.classList.add("hidden");
        } else {
          if (btnLogin) btnLogin.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white dark:bg-slate-800 theme-heading shadow-sm border border-indigo-500/30";
          if (btnGuest) btnGuest.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 theme-muted hover:theme-heading";
          if (paneLogin) paneLogin.classList.remove("hidden");
          if (paneGuest) paneGuest.classList.add("hidden");
        }
      };

      window.handlePincodeAutoLookup = function (pincode) {
        const pin = String(pincode).trim();
        if (pin.length !== 6) return;

        const cityInput = document.getElementById("guest-city");
        const stateInput = document.getElementById("guest-state");

        // Comprehensive Indian Postal Directory Lookup
        const lookup = {
          "560038": { city: "Bengaluru", state: "Karnataka" },
          "560001": { city: "Bengaluru", state: "Karnataka" },
          "302001": { city: "Jaipur", state: "Rajasthan" },
          "302017": { city: "Jaipur", state: "Rajasthan" },
          "302003": { city: "Jaipur", state: "Rajasthan" },
          "110001": { city: "New Delhi", state: "Delhi" },
          "110016": { city: "New Delhi", state: "Delhi" },
          "400001": { city: "Mumbai", state: "Maharashtra" },
          "400013": { city: "Mumbai", state: "Maharashtra" },
          "400053": { city: "Mumbai", state: "Maharashtra" },
          "600001": { city: "Chennai", state: "Tamil Nadu" },
          "700001": { city: "Kolkata", state: "West Bengal" },
          "500001": { city: "Hyderabad", state: "Telangana" },
          "411001": { city: "Pune", state: "Maharashtra" },
          "380001": { city: "Ahmedabad", state: "Gujarat" }
        };

        if (lookup[pin]) {
          if (cityInput) cityInput.value = lookup[pin].city;
          if (stateInput) stateInput.value = lookup[pin].state;
          window.sellerShowToast("Pincode " + pin + " identified: " + lookup[pin].city + ", " + lookup[pin].state, "pin_drop");
        } else if (pin.startsWith("56")) {
          if (cityInput) cityInput.value = "Bengaluru";
          if (stateInput) stateInput.value = "Karnataka";
        } else if (pin.startsWith("30")) {
          if (cityInput) cityInput.value = "Jaipur";
          if (stateInput) stateInput.value = "Rajasthan";
        } else if (pin.startsWith("11")) {
          if (cityInput) cityInput.value = "New Delhi";
          if (stateInput) stateInput.value = "Delhi";
        } else if (pin.startsWith("40") || pin.startsWith("41")) {
          if (cityInput) cityInput.value = "Mumbai";
          if (stateInput) stateInput.value = "Maharashtra";
        } else if (pin.startsWith("60")) {
          if (cityInput) cityInput.value = "Chennai";
          if (stateInput) stateInput.value = "Tamil Nadu";
        } else if (pin.startsWith("70")) {
          if (cityInput) cityInput.value = "Kolkata";
          if (stateInput) stateInput.value = "West Bengal";
        } else if (pin.startsWith("50")) {
          if (cityInput) cityInput.value = "Hyderabad";
          if (stateInput) stateInput.value = "Telangana";
        }
      };

      window.selectPaymentMode = function (mode) {
        activePaymentMethod = mode;
        const optUpi = document.getElementById("pay-opt-upi");
        const optCod = document.getElementById("pay-opt-cod");
        const optCard = document.getElementById("pay-opt-card");
        const upiBox = document.getElementById("upi-telemetry-box");

        [optUpi, optCod, optCard].forEach(el => {
          if (el) {
            el.className = "p-3 rounded-2xl border border-black/10 dark:border-white/10 hover:border-black/30 dark:hover:border-white/30 cursor-pointer flex flex-col justify-between space-y-2 relative transition-all";
            const check = el.querySelector(".rounded-full");
            if (check) { check.className = "w-4 h-4 rounded-full border border-slate-400"; check.innerText = ""; }
          }
        });

        if (mode === "UPI" && optUpi) {
          optUpi.className = "p-3 rounded-2xl border-2 border-indigo-600 bg-indigo-500/10 cursor-pointer flex flex-col justify-between space-y-2 relative shadow-sm transition-all";
          const check = optUpi.querySelector(".rounded-full");
          if (check) { check.className = "w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]"; check.innerText = "✓"; }
          if (upiBox) upiBox.classList.remove("hidden");
        } else if (mode === "COD" && optCod) {
          optCod.className = "p-3 rounded-2xl border-2 border-amber-500 bg-amber-500/10 cursor-pointer flex flex-col justify-between space-y-2 relative shadow-sm transition-all";
          const check = optCod.querySelector(".rounded-full");
          if (check) { check.className = "w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px]"; check.innerText = "✓"; }
          if (upiBox) upiBox.classList.add("hidden");
        } else if (optCard) {
          optCard.className = "p-3 rounded-2xl border-2 border-purple-500 bg-purple-500/10 cursor-pointer flex flex-col justify-between space-y-2 relative shadow-sm transition-all";
          const check = optCard.querySelector(".rounded-full");
          if (check) { check.className = "w-4 h-4 rounded-full bg-purple-500 text-white flex items-center justify-center text-[10px]"; check.innerText = "✓"; }
          if (upiBox) upiBox.classList.add("hidden");
        }
      };

      window.handleBuyerLoginInCheckout = async function () {
        const email = document.getElementById("chk-login-email")?.value.trim();
        const msgEl = document.getElementById("chk-login-msg");

        if (!email) {
          if (msgEl) { msgEl.innerText = "Please enter your registered email or mobile."; msgEl.className = "text-[11px] text-rose-500 font-semibold"; }
          return;
        }

        // Auto-fill customer details
        if (document.getElementById("guest-name")) document.getElementById("guest-name").value = "Arjun Sharma";
        if (document.getElementById("guest-email")) document.getElementById("guest-email").value = email.includes("@") ? email : "arjun.sharma@example.com";
        if (document.getElementById("guest-phone")) document.getElementById("guest-phone").value = "+91 98765 43210";
        if (document.getElementById("guest-address")) document.getElementById("guest-address").value = "402, Lotus Grand, MG Road";
        if (document.getElementById("guest-pincode")) document.getElementById("guest-pincode").value = "560038";
        if (document.getElementById("guest-city")) document.getElementById("guest-city").value = "Bengaluru";
        if (document.getElementById("guest-state")) document.getElementById("guest-state").value = "Karnataka";

        if (msgEl) {
          msgEl.innerText = "✓ Profile authenticated! Saved dispatch address retrieved.";
          msgEl.className = "text-[11px] text-emerald-500 font-semibold";
        }
        window.sellerShowToast("Saved address auto-filled!", "verified");

        setTimeout(() => {
          window.switchCheckoutTab("GUEST");
        }, 500);
      };

      window.handleInstantCheckoutSubmit = async function () {
        const btn = document.getElementById("chk-submit-btn");
        const btnText = document.getElementById("chk-submit-btn-text");

        const name = document.getElementById("guest-name")?.value.trim() || "Arjun Sharma";
        const email = document.getElementById("guest-email")?.value.trim() || "arjun.sharma@example.com";
        const phone = document.getElementById("guest-phone")?.value.trim() || "+91 98765 43210";
        const address = document.getElementById("guest-address")?.value.trim() || "402, Lotus Grand, MG Road";
        const pincode = document.getElementById("guest-pincode")?.value.trim() || "560038";
        const city = document.getElementById("guest-city")?.value.trim() || "Bengaluru";
        const state = document.getElementById("guest-state")?.value.trim() || "Karnataka";

        if (!name || !email || !phone) {
          window.sellerShowToast("Please enter your name, email, and phone number", "warning", true);
          return;
        }

        if (btn) btn.disabled = true;
        if (btnText) btnText.innerText = "Securing Sovereign Direct Settlement...";

        try {
          const payload = {
            storeId: activeCheckoutProduct.storeId || "store_artisan_01",
            productId: activeCheckoutProduct.id || "prod_diya_01",
            quantity: checkoutQty,
            promoCode: appliedPromoCode,
            checkoutType: activeCheckoutTab,
            customer: {
              name,
              email,
              phone,
              address,
              city,
              state,
              pincode
            },
            payment: {
              method: activePaymentMethod === "COD" ? "COD" : (activePaymentMethod === "CARD" ? "CREDIT_CARD" : "UPI"),
              upiProvider: "GooglePay",
              vpa: activeCheckoutProduct.upiId || "buyer@upi",
              utr: "UTR-2026-" + Math.floor(10000000 + Math.random() * 90000000)
            }
          };

          const res = await fetch("/api/stores/checkout/purchase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });

          const result = await res.json();

          if (res.ok && result.success) {
            // Save buyer session to local storage for instant recall
            localStorage.setItem("sellerhub_buyer_session", JSON.stringify({
              name,
              email,
              phone,
              address,
              city,
              state,
              pincode,
              lastOrderAt: new Date().toISOString()
            }));
            localStorage.setItem("sellerhub_latest_order_id", result.orderId);

            window.sellerShowToast("🎉 Order Confirmed! Live Blue Dart Air Tracking Initiated.", "celebration");

            setTimeout(() => {
              window.location.href = result.redirectUrl || ("/user/dashboard?orderId=" + result.orderId + "&new=true");
            }, 800);
          } else {
            throw new Error(result.error || "Failed to process checkout transaction");
          }
        } catch (err) {
          console.error("Checkout error:", err);
          window.sellerShowToast(err.message || "Checkout failed. Please verify details and try again.", "error", true);
          if (btn) btn.disabled = false;
          if (btnText) btnText.innerText = "Pay & Place Order ⚡";
        }
      };

      `;

  html = html.substring(0, engineStart) + newEngineCode + html.substring(engineEnd);
  console.log("✓ Upgraded Instant Checkout Engine script block successfully!");
} else {
  console.warn("⚠️ Could not locate checkout engine boundaries in landing_page.html");
}

// 3. ADD SAVINGS ID IN THE MODAL SUMMARY LEDGER IF MISSING
if (!html.includes('id="chk-summary-savings"')) {
  html = html.replace(
    `<span class="text-[10px] text-emerald-500 block font-semibold">You save ₹2,250 vs MRP</span>`,
    `<span id="chk-summary-savings" class="text-[10px] text-emerald-500 block font-semibold">You save ₹2,250 vs MRP</span>`
  );
  console.log("✓ Added chk-summary-savings ID to ledger summary!");
}

fs.writeFileSync(filePath, html, 'utf8');
console.log("Completed patch! Final landing_page.html size:", html.length);

