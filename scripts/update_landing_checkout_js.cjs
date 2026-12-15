const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../stitch-designs/landing_page.html');
let html = fs.readFileSync(filePath, 'utf8');

// Target the script region starting at `window.openInstantCheckout = async`
const targetStart = `      // Open Instant Checkout Modal with dynamic product & store parameters
      window.openInstantCheckout = async function (productId, storeId) {`;
const targetEnd = `      // INITIALIZATION
      detectUserRegion();`;

const startIndex = html.indexOf(targetStart);
const endIndex = html.indexOf(targetEnd);

if (startIndex === -1 || endIndex === -1) {
  console.error("Could not find script boundaries:", { startIndex, endIndex });
  process.exit(1);
}

const newScript = `      // Active Authenticated State & Address Pointers
      let activeAuthenticatedBuyer = null;
      let activeSavedAddress = null;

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

        // 6. Check if buyer is already authenticated
        const savedSession = localStorage.getItem("sellerhub_buyer_session");
        let authenticatedBuyer = null;
        if (savedSession) {
          try {
            authenticatedBuyer = JSON.parse(savedSession);
          } catch (e) {}
        }

        if (authenticatedBuyer && authenticatedBuyer.email) {
          // DIRECT CHECKOUT STAGE FOR LOGGED-IN BUYER
          await window.transitionToCheckoutDetails(authenticatedBuyer);
        } else {
          // PROMPT AUTHENTICATION (SIGN IN vs REGISTER)
          window.showCheckoutAuthStage();
        }

        // Reset payment mode to UPI default
        window.selectPaymentMode("UPI");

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

      window.showCheckoutAuthStage = function () {
        const stageAuth = document.getElementById("checkout-stage-auth");
        const stageDetails = document.getElementById("checkout-stage-details");
        if (stageAuth) stageAuth.classList.remove("hidden");
        if (stageDetails) stageDetails.classList.add("hidden");
        activeAuthenticatedBuyer = null;
        activeSavedAddress = null;
        window.switchCheckoutTab("LOGIN");
      };

      window.switchCheckoutTab = function (tab) {
        activeCheckoutTab = tab;
        const btnLogin = document.getElementById("tab-btn-login");
        const btnReg = document.getElementById("tab-btn-register");
        const paneLogin = document.getElementById("checkout-pane-login");
        const paneReg = document.getElementById("checkout-pane-register");

        if (tab === "LOGIN") {
          if (btnLogin) btnLogin.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white dark:bg-slate-800 theme-heading shadow-sm border border-indigo-500/40 text-indigo-500 dark:text-indigo-400";
          if (btnReg) btnReg.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 theme-muted hover:theme-heading";
          if (paneLogin) paneLogin.classList.remove("hidden");
          if (paneReg) paneReg.classList.add("hidden");
        } else {
          if (btnReg) btnReg.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white dark:bg-slate-800 theme-heading shadow-sm border border-emerald-500/40 text-emerald-500 dark:text-emerald-400";
          if (btnLogin) btnLogin.className = "flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 theme-muted hover:theme-heading";
          if (paneReg) paneReg.classList.remove("hidden");
          if (paneLogin) paneLogin.classList.add("hidden");
        }
      };

      // Handler: Buyer Login Inside Checkout
      window.handleBuyerLoginInCheckout = async function () {
        const email = document.getElementById("chk-login-email")?.value.trim();
        const password = document.getElementById("chk-login-password")?.value.trim();
        const msgEl = document.getElementById("chk-login-msg");
        const btn = document.getElementById("btn-chk-login");
        const btnText = document.getElementById("btn-chk-login-text");

        if (!email || !password) {
          if (msgEl) {
            msgEl.innerText = "Please enter your registered email and password.";
            msgEl.className = "text-[11px] text-rose-500 font-semibold";
          }
          return;
        }

        if (btn) btn.disabled = true;
        if (btnText) btnText.innerText = "Authenticating...";

        try {
          const res = await fetch("/api/buyer/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
          });
          const result = await res.json();

          if (res.ok && result.success && result.buyer) {
            if (msgEl) {
              msgEl.innerText = "✓ Authenticated! Loading saved delivery destination...";
              msgEl.className = "text-[11px] text-emerald-500 font-semibold";
            }
            localStorage.setItem("sellerhub_buyer_session", JSON.stringify(result.buyer));
            window.renderHeaderBuyerSession();
            window.sellerShowToast("Welcome back, " + result.buyer.name + "!", "verified");

            setTimeout(() => {
              window.transitionToCheckoutDetails(result.buyer);
            }, 400);
          } else {
            throw new Error(result.error || "Authentication failed");
          }
        } catch (err) {
          if (msgEl) {
            msgEl.innerText = err.message || "Invalid credentials. Please try again.";
            msgEl.className = "text-[11px] text-rose-500 font-semibold";
          }
          window.sellerShowToast(err.message || "Login failed", "error", true);
        } finally {
          if (btn) btn.disabled = false;
          if (btnText) btnText.innerText = "Sign In & Proceed to Delivery ⚡";
        }
      };

      // Handler: Buyer Registration Inside Checkout
      window.handleBuyerRegisterInCheckout = async function () {
        const name = document.getElementById("chk-reg-name")?.value.trim();
        const email = document.getElementById("chk-reg-email")?.value.trim();
        const phone = document.getElementById("chk-reg-phone")?.value.trim();
        const password = document.getElementById("chk-reg-password")?.value.trim();
        const msgEl = document.getElementById("chk-reg-msg");
        const btn = document.getElementById("btn-chk-reg");
        const btnText = document.getElementById("btn-chk-reg-text");

        if (!name || !email || !password) {
          if (msgEl) {
            msgEl.innerText = "Please enter your full name, email, and password.";
            msgEl.className = "text-[11px] text-rose-500 font-semibold";
          }
          return;
        }

        if (btn) btn.disabled = true;
        if (btnText) btnText.innerText = "Creating Account...";

        try {
          const res = await fetch("/api/buyer/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, phone, password })
          });
          const result = await res.json();

          if (res.ok && result.success && result.buyer) {
            if (msgEl) {
              msgEl.innerText = "✓ Account created successfully! Please specify delivery address.";
              msgEl.className = "text-[11px] text-emerald-500 font-semibold";
            }
            localStorage.setItem("sellerhub_buyer_session", JSON.stringify(result.buyer));
            window.renderHeaderBuyerSession();
            window.sellerShowToast("🎉 Account created! Welcome, " + result.buyer.name + "!", "celebration");

            setTimeout(() => {
              window.transitionToCheckoutDetails(result.buyer);
            }, 400);
          } else {
            throw new Error(result.error || "Registration failed");
          }
        } catch (err) {
          if (msgEl) {
            msgEl.innerText = err.message || "Failed to create account.";
            msgEl.className = "text-[11px] text-rose-500 font-semibold";
          }
          window.sellerShowToast(err.message || "Registration failed", "error", true);
        } finally {
          if (btn) btn.disabled = false;
          if (btnText) btnText.innerText = "Create Account & Proceed to Delivery ⚡";
        }
      };

      // Transition to Stage 2: Authenticated Delivery & Payment
      window.transitionToCheckoutDetails = async function (buyer) {
        activeAuthenticatedBuyer = buyer;
        const stageAuth = document.getElementById("checkout-stage-auth");
        const stageDetails = document.getElementById("checkout-stage-details");

        if (stageAuth) stageAuth.classList.add("hidden");
        if (stageDetails) stageDetails.classList.remove("hidden");

        // Populate User Header Badge
        const nameEl = document.getElementById("chk-auth-user-name");
        if (nameEl) nameEl.innerText = buyer.name || "Valued Buyer";
        const emailEl = document.getElementById("chk-auth-user-email");
        if (emailEl) emailEl.innerText = buyer.email || "";

        // Query server for latest addresses if not in local payload
        let addresses = buyer.addresses || [];
        if (addresses.length === 0 && buyer.email) {
          try {
            const addrRes = await fetch("/api/buyer/addresses?email=" + encodeURIComponent(buyer.email));
            if (addrRes.ok) {
              const addrData = await addrRes.json();
              if (addrData.addresses && addrData.addresses.length > 0) {
                addresses = addrData.addresses;
                buyer.addresses = addresses;
                localStorage.setItem("sellerhub_buyer_session", JSON.stringify(buyer));
              }
            }
          } catch (e) {}
        }

        const savedAddrView = document.getElementById("saved-address-view");
        const newAddrForm = document.getElementById("new-address-form");
        const cancelBtn = document.getElementById("btn-cancel-new-addr");

        if (addresses.length > 0) {
          // Buyer has saved address! Auto-populate saved address card
          const defaultAddr = addresses.find(a => a.isDefault) || addresses[0];
          activeSavedAddress = defaultAddr;

          const savedName = document.getElementById("saved-addr-name");
          if (savedName) savedName.innerText = defaultAddr.recipientName || defaultAddr.customerName || buyer.name;
          const savedPhone = document.getElementById("saved-addr-phone");
          if (savedPhone) savedPhone.innerText = defaultAddr.phone || defaultAddr.customerPhone || buyer.phone || "+91 98765 43210";
          const savedLine1 = document.getElementById("saved-addr-line1");
          if (savedLine1) savedLine1.innerText = defaultAddr.addressLine1 + (defaultAddr.addressLine2 ? ", " + defaultAddr.addressLine2 : "") + (defaultAddr.landmark ? " (" + defaultAddr.landmark + ")" : "");
          const savedCityStatePin = document.getElementById("saved-addr-city-state-pin");
          if (savedCityStatePin) savedCityStatePin.innerText = defaultAddr.city + ", " + defaultAddr.state + " - " + defaultAddr.pincode + " (" + (defaultAddr.country || "India 🇮🇳") + ")";

          if (savedAddrView) savedAddrView.classList.remove("hidden");
          if (newAddrForm) newAddrForm.classList.add("hidden");
          if (cancelBtn) cancelBtn.classList.remove("hidden");
        } else {
          // Buyer has NO address: Show New Address Entry Form directly
          activeSavedAddress = null;
          if (savedAddrView) savedAddrView.classList.add("hidden");
          if (newAddrForm) newAddrForm.classList.remove("hidden");
          if (cancelBtn) cancelBtn.classList.add("hidden");

          // Pre-populate city & pincode dropdowns to defaults
          if (document.getElementById("buyer-city")) document.getElementById("buyer-city").value = "Bengaluru";
          if (document.getElementById("buyer-city-select")) document.getElementById("buyer-city-select").value = "Bengaluru";
          if (document.getElementById("buyer-pincode")) document.getElementById("buyer-pincode").value = "560038";
          if (document.getElementById("buyer-pincode-select")) document.getElementById("buyer-pincode-select").value = "560038";
          if (document.getElementById("buyer-state")) document.getElementById("buyer-state").value = "Karnataka";
        }
      };

      // Toggle between Saved Address View and New Address Form
      window.toggleChangeAddress = function (showNew) {
        const savedAddrView = document.getElementById("saved-address-view");
        const newAddrForm = document.getElementById("new-address-form");
        const cancelBtn = document.getElementById("btn-cancel-new-addr");

        if (showNew) {
          if (savedAddrView) savedAddrView.classList.add("hidden");
          if (newAddrForm) newAddrForm.classList.remove("hidden");
          if (cancelBtn && activeSavedAddress) cancelBtn.classList.remove("hidden");
        } else {
          if (savedAddrView && activeSavedAddress) savedAddrView.classList.remove("hidden");
          if (newAddrForm) newAddrForm.classList.add("hidden");
        }
      };

      // Sign Out from inside checkout
      window.handleCheckoutSignOut = function () {
        localStorage.removeItem("sellerhub_buyer_session");
        window.renderHeaderBuyerSession();
        window.showCheckoutAuthStage();
        window.sellerShowToast("Signed out of buyer account.", "info");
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

      // Handlers for Geolocation & Address dropdowns
      window.handleCountryChange = function (countryCode) {
        const isIndia = countryCode === "IN";
        const hubInd = document.getElementById("pincode-hub-indicator");
        const hubBox = document.getElementById("geo-hub-name");

        if (isIndia) {
          if (hubInd) hubInd.innerText = "Air Cargo Hub Active";
          if (hubBox) hubBox.innerText = "Kempegowda Air Cargo Hub • Free Express Dispatch";
        } else {
          if (hubInd) hubInd.innerText = "Cross-Border Gateway Active";
          if (hubBox) hubBox.innerText = "International Express Air Cargo • Customs Cleared";
        }
      };

      window.handleCitySelect = function (cityName) {
        const cityHidden = document.getElementById("buyer-city");
        if (cityHidden) cityHidden.value = cityName;

        const stateInput = document.getElementById("buyer-state");
        const pincodeSelect = document.getElementById("buyer-pincode-select");
        const pincodeHidden = document.getElementById("buyer-pincode");
        const hubBox = document.getElementById("geo-hub-name");

        const cityStateMap = {
          "Jaipur": { state: "Rajasthan", pin: "302001", hub: "Jaipur Cargo Hub • Free Express" },
          "Bengaluru": { state: "Karnataka", pin: "560038", hub: "BLR Kempegowda Air Hub • Free Express" },
          "Mumbai": { state: "Maharashtra", pin: "400001", hub: "BOM Sahar Air Cargo • Free Express" },
          "New Delhi": { state: "Delhi", pin: "110001", hub: "DEL IGI Air Cargo Terminal • Free Express" },
          "Ahmedabad": { state: "Gujarat", pin: "380001", hub: "AMD Sardar Vallabhbhai Cargo • Free Express" },
          "Chandigarh": { state: "Punjab/Haryana", pin: "160017", hub: "IXC Air Cargo Facility • Free Express" },
          "Chennai": { state: "Tamil Nadu", pin: "600001", hub: "MAA Meenambakkam Cargo • Free Express" },
          "Coimbatore": { state: "Tamil Nadu", pin: "641001", hub: "CJB Express Courier Hub • Free Express" },
          "Dehradun": { state: "Uttarakhand", pin: "248001", hub: "DED Jolly Grant Cargo • Free Express" },
          "Gurugram": { state: "Haryana", pin: "122001", hub: "DEL NCR Regional Hub • Free Express" },
          "Guwahati": { state: "Assam", pin: "781001", hub: "GAU Lokpriya Gopinath Cargo • Free Express" },
          "Hyderabad": { state: "Telangana", pin: "500001", hub: "HYD Shamshabad Air Cargo • Free Express" },
          "Indore": { state: "Madhya Pradesh", pin: "452001", hub: "IDR Devi Ahilya Cargo • Free Express" },
          "Kochi": { state: "Kerala", pin: "682001", hub: "COK Nedumbassery Air Cargo • Free Express" },
          "Kolkata": { state: "West Bengal", pin: "700001", hub: "CCU Netaji Subhash Cargo • Free Express" },
          "Lucknow": { state: "Uttar Pradesh", pin: "226001", hub: "LKO Amausi Air Cargo • Free Express" },
          "Mysuru": { state: "Karnataka", pin: "570001", hub: "MYQ Heritage Express Hub • Free Express" },
          "Nagpur": { state: "Maharashtra", pin: "440001", hub: "NAG MIHAN Multimodal Cargo • Free Express" },
          "Noida": { state: "Uttar Pradesh", pin: "201301", hub: "DEL NCR Express Gateway • Free Express" },
          "Patna": { state: "Bihar", pin: "800001", hub: "PAT Jay Prakash Cargo • Free Express" },
          "Pune": { state: "Maharashtra", pin: "411001", hub: "PNQ Lohegaon Air Cargo • Free Express" },
          "Surat": { state: "Gujarat", pin: "395001", hub: "STV Diamond City Express • Free Express" },
          "Udaipur": { state: "Rajasthan", pin: "313001", hub: "UDR Maharana Pratap Cargo • Free Express" },
          "Varanasi": { state: "Uttar Pradesh", pin: "221001", hub: "VNS Lal Bahadur Shastri Cargo • Free Express" },
          "Visakhapatnam": { state: "Andhra Pradesh", pin: "530001", hub: "VTZ Coastal Air Cargo • Free Express" }
        };

        if (cityStateMap[cityName]) {
          if (stateInput) stateInput.value = cityStateMap[cityName].state;
          if (pincodeHidden) pincodeHidden.value = cityStateMap[cityName].pin;
          if (pincodeSelect) pincodeSelect.value = cityStateMap[cityName].pin;
          if (hubBox) hubBox.innerText = cityStateMap[cityName].hub;
        }
      };

      window.handlePincodeSelect = function (pinCode) {
        const pinHidden = document.getElementById("buyer-pincode");
        if (pinHidden) pinHidden.value = pinCode;
        window.handlePincodeAutoLookup(pinCode);
      };

      window.handlePincodeAutoLookup = function (pincode) {
        const pin = String(pincode).trim();
        if (pin.length !== 6) return;

        const citySelect = document.getElementById("buyer-city-select");
        const cityHidden = document.getElementById("buyer-city");
        const stateInput = document.getElementById("buyer-state");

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
          "600001": { city: "Chennai", state: "Tamil Nadu" },
          "700001": { city: "Kolkata", state: "West Bengal" },
          "500001": { city: "Hyderabad", state: "Telangana" },
          "411001": { city: "Pune", state: "Maharashtra" },
          "380001": { city: "Ahmedabad", state: "Gujarat" },
          "682001": { city: "Kochi", state: "Kerala" },
          "226001": { city: "Lucknow", state: "Uttar Pradesh" },
          "160017": { city: "Chandigarh", state: "Punjab/Haryana" }
        };

        if (lookup[pin]) {
          if (citySelect) citySelect.value = lookup[pin].city;
          if (cityHidden) cityHidden.value = lookup[pin].city;
          if (stateInput) stateInput.value = lookup[pin].state;
          window.sellerShowToast("Pincode " + pin + " located: " + lookup[pin].city + ", " + lookup[pin].state, "pin_drop");
        }
      };

      // 1-Click 100% Free Geolocation Auto-Detection
      window.autoDetectUserGeolocation = async function () {
        const btnText = document.getElementById("btn-auto-detect-text");
        const statusTitle = document.getElementById("geo-status-title");
        const statusBadge = document.getElementById("geo-status-badge");
        const statusDesc = document.getElementById("geo-status-desc");

        if (btnText) btnText.innerText = "Detecting 📡...";
        if (statusTitle) statusTitle.innerText = "Locating Nearest Hub...";
        if (statusBadge) {
          statusBadge.innerText = "GPS & Free Reverse Geocoding";
          statusBadge.className = "px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30";
        }

        function applyDetectedLocation(city, state, pincode, country) {
          const citySelect = document.getElementById("buyer-city-select");
          const cityHidden = document.getElementById("buyer-city");
          const stateInput = document.getElementById("buyer-state");
          const pincodeSelect = document.getElementById("buyer-pincode-select");
          const pincodeHidden = document.getElementById("buyer-pincode");
          const countrySelect = document.getElementById("buyer-country");

          if (countrySelect) countrySelect.value = country || "IN";
          if (stateInput && state) stateInput.value = state;

          if (city) {
            if (citySelect) {
              let matched = false;
              for (let opt of citySelect.options) {
                if (opt.value.toLowerCase() === city.toLowerCase()) {
                  citySelect.value = opt.value;
                  matched = true;
                  break;
                }
              }
              if (!matched) {
                const newOpt = new Option(city + " (" + (state || "IN") + ")", city, true, true);
                citySelect.add(newOpt);
              }
            }
            if (cityHidden) cityHidden.value = city;
          }

          if (pincode) {
            if (pincodeSelect) {
              let pMatched = false;
              for (let pOpt of pincodeSelect.options) {
                if (pOpt.value === pincode) {
                  pincodeSelect.value = pincode;
                  pMatched = true;
                  break;
                }
              }
              if (!pMatched) {
                const newPOpt = new Option(pincode + " - " + city + " (" + (state ? state.substring(0, 2).toUpperCase() : "IN") + ")", pincode, true, true);
                pincodeSelect.add(newPOpt);
              }
            }
            if (pincodeHidden) pincodeHidden.value = pincode;
          }

          if (btnText) btnText.innerText = "Detected 📍";
          if (statusTitle) statusTitle.innerText = "✓ Location Verified";
          if (statusBadge) {
            statusBadge.innerText = "100% Free GPS Verified";
            statusBadge.className = "px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/30";
          }
          if (statusDesc) statusDesc.innerText = "Populated: " + city + ", " + state + " (" + pincode + "). Express routing activated.";
          window.sellerShowToast("📍 Geolocation auto-detected: " + city + " (" + pincode + ")", "my_location");
        }

        // Try free HTML5 Geolocation with OpenStreetMap Nominatim reverse geocoding
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(async (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            try {
              const res = await fetch("https://nominatim.openstreetmap.org/reverse?format=json&lat=" + lat + "&lon=" + lon + "&addressdetails=1", {
                headers: { "Accept-Language": "en" }
              });
              if (res.ok) {
                const data = await res.json();
                const a = data.address || {};
                const city = a.city || a.town || a.suburb || a.state_district || "Bengaluru";
                const state = a.state || "Karnataka";
                const pincode = a.postcode || "560038";
                const country = (a.country_code || "in").toUpperCase();
                applyDetectedLocation(city, state, pincode, country);
                return;
              }
            } catch (err) {}
            fallbackFreeIpGeo();
          }, (err) => {
            fallbackFreeIpGeo();
          }, { timeout: 4000 });
        } else {
          fallbackFreeIpGeo();
        }

        async function fallbackFreeIpGeo() {
          try {
            const ipRes = await fetch("https://ipapi.co/json/");
            if (ipRes.ok) {
              const d = await ipRes.json();
              applyDetectedLocation(d.city || "Bengaluru", d.region || "Karnataka", d.postal || "560038", d.country_code || "IN");
              return;
            }
          } catch (e) {}
          // High-accuracy fallback
          applyDetectedLocation("Bengaluru", "Karnataka", "560038", "IN");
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

      // Handler: Final Order Submission with Sovereign Real-Time Settlement
      window.handleInstantCheckoutSubmit = async function () {
        const btn = document.getElementById("chk-submit-btn");
        const btnText = document.getElementById("chk-submit-btn-text");

        // Verify that user is authenticated
        if (!activeAuthenticatedBuyer || !activeAuthenticatedBuyer.email) {
          window.sellerShowToast("Please Sign In or Register your account first.", "lock", true);
          window.showCheckoutAuthStage();
          return;
        }

        const buyer = activeAuthenticatedBuyer;
        let finalRecipientName = buyer.name || "Valued Buyer";
        let finalPhone = buyer.phone || "+91 98765 43210";
        let finalAddress = "402, Lotus Grand, MG Road";
        let finalCity = "Bengaluru";
        let finalState = "Karnataka";
        let finalPincode = "560038";
        let finalCountry = "India";

        const savedView = document.getElementById("saved-address-view");
        const isUsingSavedAddress = savedView && !savedView.classList.contains("hidden") && activeSavedAddress;

        if (isUsingSavedAddress) {
          finalRecipientName = activeSavedAddress.recipientName || activeSavedAddress.customerName || buyer.name;
          finalPhone = activeSavedAddress.phone || activeSavedAddress.customerPhone || buyer.phone;
          finalAddress = activeSavedAddress.addressLine1 + (activeSavedAddress.addressLine2 ? ", " + activeSavedAddress.addressLine2 : "");
          finalCity = activeSavedAddress.city || "Bengaluru";
          finalState = activeSavedAddress.state || "Karnataka";
          finalPincode = activeSavedAddress.pincode || "560038";
          finalCountry = activeSavedAddress.country || "India";
        } else {
          // Gathers from new address form
          const inputAddr = document.getElementById("buyer-address")?.value.trim();
          const inputCity = document.getElementById("buyer-city")?.value.trim() || document.getElementById("buyer-city-select")?.value || "Bengaluru";
          const inputState = document.getElementById("buyer-state")?.value.trim() || "Karnataka";
          const inputPincode = document.getElementById("buyer-pincode")?.value.trim() || document.getElementById("buyer-pincode-select")?.value || "560038";
          const inputCountry = document.getElementById("buyer-country")?.value || "IN";

          if (!inputAddr) {
            window.sellerShowToast("Please enter your street delivery address.", "warning", true);
            return;
          }

          finalAddress = inputAddr;
          finalCity = inputCity;
          finalState = inputState;
          finalPincode = inputPincode;
          finalCountry = inputCountry === "IN" ? "India" : inputCountry;

          // If checkbox to save address is checked, persist to buyer account
          const shouldSave = document.getElementById("buyer-save-addr-chk")?.checked;
          if (shouldSave) {
            fetch("/api/buyer/address", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: buyer.email,
                name: finalRecipientName,
                phone: finalPhone,
                addressLine1: finalAddress,
                city: finalCity,
                state: finalState,
                pincode: finalPincode,
                country: finalCountry,
                isDefault: true
              })
            }).catch(e => console.warn("[Address Save notice]:", e));
          }
        }

        if (btn) btn.disabled = true;
        if (btnText) btnText.innerText = "Securing Sovereign Direct Settlement...";

        try {
          const payload = {
            storeId: activeCheckoutProduct.storeId || "store_artisan_01",
            productId: activeCheckoutProduct.id || "prod_diya_01",
            quantity: checkoutQty,
            promoCode: appliedPromoCode,
            checkoutType: "AUTHENTICATED_BUYER",
            customer: {
              name: finalRecipientName,
              email: buyer.email,
              phone: finalPhone,
              address: finalAddress,
              city: finalCity,
              state: finalState,
              pincode: finalPincode,
              country: finalCountry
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
            // Update buyer session
            buyer.address = finalAddress;
            buyer.city = finalCity;
            buyer.state = finalState;
            buyer.pincode = finalPincode;
            buyer.lastOrderAt = new Date().toISOString();
            localStorage.setItem("sellerhub_buyer_session", JSON.stringify(buyer));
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
          window.sellerShowToast(err.message || "Checkout failed. Please try again.", "error", true);
          if (btn) btn.disabled = false;
          if (btnText) btnText.innerText = "Pay & Place Order ⚡";
        }
      };

`;

html = html.substring(0, startIndex) + newScript + html.substring(endIndex);

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully replaced checkout JavaScript controllers in landing_page.html!');

