const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../stitch-designs/landing_page.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. Target the old guest checkout HTML block
const targetOldTabs = `        <!-- 3. DUAL CHECKOUT TAB SELECTOR (GUEST vs USER LOGIN) -->`;
const targetEndOldTabs = `        <!-- 4. SOVEREIGN PAYMENT METHOD SELECTOR -->`;

const startIndex = html.indexOf(targetOldTabs);
const endIndex = html.indexOf(targetEndOldTabs);

if (startIndex === -1 || endIndex === -1) {
  console.error("Could not locate modal tabs boundaries:", { startIndex, endIndex });
  process.exit(1);
}

const newModalStagesHtml = `        <!-- ========================================================================= -->
        <!-- 3. STAGE 1: BUYER AUTHENTICATION (LOGIN vs REGISTER - NO GUEST CHECKOUT)  -->
        <!-- ========================================================================= -->
        <div id="checkout-stage-auth" class="space-y-4">
          
          <!-- AUTH TAB SELECTOR: LOGIN vs REGISTER (ZERO GUEST CHECKOUT) -->
          <div class="flex rounded-2xl p-1 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
            <button type="button" id="tab-btn-login" onclick="window.switchCheckoutTab('LOGIN')" class="flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white dark:bg-slate-800 theme-heading shadow-sm border border-indigo-500/40 text-indigo-500 dark:text-indigo-400">
              <span class="material-symbols-outlined text-base notranslate" translate="no">login</span>
              <span>🔑 Sign In to Your Account</span>
            </button>
            <button type="button" id="tab-btn-register" onclick="window.switchCheckoutTab('REGISTER')" class="flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 theme-muted hover:theme-heading">
              <span class="material-symbols-outlined text-base notranslate" translate="no">person_add</span>
              <span>✨ Register New Account</span>
            </button>
          </div>

          <!-- PANE A: BUYER LOGIN FORM -->
          <div id="checkout-pane-login" class="space-y-3">
            <div class="p-4 rounded-2xl theme-elevated text-xs space-y-3 border border-black/10 dark:border-white/10">
              <div class="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
                <span class="font-bold text-xs theme-heading flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">badge</span>
                  <span>Registered Buyer Sign In</span>
                </span>
                <span class="text-[10px] text-emerald-500 font-mono font-semibold">1-Click Auto Address</span>
              </div>
              <p class="theme-muted" style="text-align: justify !important; text-justify: inter-word !important;">
                Sign in with your email or mobile to access your saved delivery address, past orders, and unlocked sovereign coupons.
              </p>
              
              <div class="space-y-2.5">
                <div class="space-y-1.5">
                  <label class="font-bold text-xs theme-heading flex items-center justify-between">
                    <span class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">mail</span>
                      <span>Registered Email Address *</span>
                    </span>
                    <span class="text-[10px] text-indigo-500 font-mono font-bold">Required</span>
                  </label>
                  <div class="relative">
                    <input id="chk-login-email" type="email" placeholder="e.g. arjun.sharma@example.com" value="arjun.sharma@example.com" required class="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-medium">
                    <span class="material-symbols-outlined text-sm text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 notranslate" translate="no">alternate_email</span>
                  </div>
                </div>

                <div class="space-y-1.5">
                  <label class="font-bold text-xs theme-heading flex items-center justify-between">
                    <span class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">lock</span>
                      <span>Password or 6-Digit PIN *</span>
                    </span>
                    <a href="javascript:void(0)" onclick="window.toggleAuthModal('forgot')" class="text-[10px] text-indigo-500 hover:underline">Forgot?</a>
                  </label>
                  <div class="relative">
                    <input id="chk-login-password" type="password" placeholder="••••••••" value="password123" required class="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-mono">
                    <span class="material-symbols-outlined text-sm text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 notranslate" translate="no">key</span>
                  </div>
                </div>
              </div>

              <button type="button" id="btn-chk-login" onclick="window.handleBuyerLoginInCheckout()" class="w-full py-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">login</span>
                <span id="btn-chk-login-text">Sign In &amp; Proceed to Delivery ⚡</span>
              </button>
              
              <div id="chk-login-msg" class="text-[11px] text-center font-medium"></div>

              <div class="pt-2 text-center text-xs theme-muted border-t border-black/5 dark:border-white/5">
                <span>New shopper on SellerHub? </span>
                <button type="button" onclick="window.switchCheckoutTab('REGISTER')" class="font-bold text-indigo-500 hover:underline cursor-pointer">
                  Create account in 10 seconds &rarr;
                </button>
              </div>
            </div>
          </div>

          <!-- PANE B: BUYER REGISTER FORM -->
          <div id="checkout-pane-register" class="space-y-3 hidden">
            <div class="p-4 rounded-2xl theme-elevated text-xs space-y-3 border border-black/10 dark:border-white/10">
              <div class="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
                <span class="font-bold text-xs theme-heading flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">person_add</span>
                  <span>Create Sovereign Buyer Account</span>
                </span>
                <span class="text-[10px] text-emerald-500 font-mono font-semibold">100% Free • Direct D2C</span>
              </div>
              <p class="theme-muted" style="text-align: justify !important; text-justify: inter-word !important;">
                Join 18,000+ conscious buyers. Enjoy zero middlemen take-rates, verified Blue Dart express delivery, and pan-India warranty protection.
              </p>

              <div class="space-y-2.5">
                <div class="space-y-1">
                  <label class="font-bold text-xs theme-heading flex items-center justify-between">
                    <span class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">person</span>
                      <span>Full Name *</span>
                    </span>
                    <span class="text-[10px] text-indigo-500 font-mono">Required</span>
                  </label>
                  <input id="chk-reg-name" type="text" placeholder="e.g. Arjun Sharma" value="Arjun Sharma" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-medium">
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div class="space-y-1">
                    <label class="font-bold text-xs theme-heading flex items-center gap-1">
                      <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">mail</span>
                      <span>Email Address *</span>
                    </label>
                    <input id="chk-reg-email" type="email" placeholder="e.g. arjun.sharma@example.com" value="arjun.sharma@example.com" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-medium">
                  </div>

                  <div class="space-y-1">
                    <label class="font-bold text-xs theme-heading flex items-center gap-1">
                      <span class="material-symbols-outlined text-sm text-slate-400 notranslate" translate="no">phone</span>
                      <span>Mobile (+91 WhatsApp) *</span>
                    </label>
                    <input id="chk-reg-phone" type="tel" placeholder="+91 98765 43210" value="+91 98765 43210" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-mono">
                  </div>
                </div>

                <div class="space-y-1">
                  <label class="font-bold text-xs theme-heading flex items-center justify-between">
                    <span class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">lock</span>
                      <span>Choose Account Password *</span>
                    </span>
                    <span class="text-[10px] theme-muted font-mono">Min 6 characters</span>
                  </label>
                  <input id="chk-reg-password" type="password" placeholder="••••••••" value="password123" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 text-xs font-mono">
                </div>
              </div>

              <button type="button" id="btn-chk-reg" onclick="window.handleBuyerRegisterInCheckout()" class="w-full py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span>
                <span id="btn-chk-reg-text">Create Account &amp; Proceed to Delivery ⚡</span>
              </button>

              <div id="chk-reg-msg" class="text-[11px] text-center font-medium"></div>

              <div class="pt-2 text-center text-xs theme-muted border-t border-black/5 dark:border-white/5">
                <span>Already registered? </span>
                <button type="button" onclick="window.switchCheckoutTab('LOGIN')" class="font-bold text-indigo-500 hover:underline cursor-pointer">
                  Sign in to your account &rarr;
                </button>
              </div>
            </div>
          </div>

        </div>

        <!-- ========================================================================= -->
        <!-- 3B. STAGE 2: AUTHENTICATED BUYER CHECKOUT (AUTO ADDRESS & PAYMENT)        -->
        <!-- ========================================================================= -->
        <div id="checkout-stage-details" class="space-y-4 hidden">
          
          <!-- AUTHENTICATED USER HEADER PILL -->
          <div class="p-3 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-emerald-500/10 to-teal-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 shadow-xs">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-base notranslate" translate="no">verified_user</span>
              </div>
              <div class="min-w-0 text-left">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-xs theme-heading truncate" id="chk-auth-user-name">Arjun Sharma</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
                    ✓ Verified Account
                  </span>
                </div>
                <p class="text-[11px] theme-muted truncate" id="chk-auth-user-email">arjun.sharma@example.com</p>
              </div>
            </div>
            <button type="button" onclick="window.handleCheckoutSignOut()" id="chk-auth-switch-btn" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 theme-muted hover:text-rose-500 transition-all flex items-center gap-1 shrink-0 cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">logout</span>
              <span>Switch Account</span>
            </button>
          </div>

          <!-- DELIVERY DESTINATION SECTION -->
          <div class="space-y-3">
            
            <!-- OPTION A: AUTO-POPULATED SAVED ADDRESS CARD (When address exists) -->
            <div id="saved-address-view" class="p-3.5 rounded-2xl theme-elevated border-2 border-emerald-500/40 space-y-2.5 bg-emerald-500/[0.02]">
              <div class="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
                <span class="font-bold text-xs theme-heading flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">home_pin</span>
                  <span>Dispatch Destination (Auto-Populated)</span>
                </span>
                <button type="button" id="btn-toggle-change-addr" onclick="window.toggleChangeAddress(true)" class="text-[11px] text-indigo-500 font-bold hover:underline flex items-center gap-1 cursor-pointer">
                  <span class="material-symbols-outlined text-xs notranslate" translate="no">edit</span>
                  <span>Change / Add Address</span>
                </button>
              </div>

              <div class="space-y-1 text-xs">
                <div class="flex items-center justify-between">
                  <strong class="theme-heading text-xs" id="saved-addr-name">Arjun Sharma</strong>
                  <span class="text-xs font-mono font-semibold theme-muted" id="saved-addr-phone">+91 98765 43210</span>
                </div>
                <p class="theme-heading text-xs leading-relaxed" id="saved-addr-line1">402, Lotus Grand, 100 Feet Road, Indiranagar Stage 1</p>
                <p class="text-[11px] theme-muted" id="saved-addr-city-state-pin">Bengaluru, Karnataka - 560038 (India 🇮🇳)</p>
              </div>

              <div class="pt-1 flex items-center justify-between text-[10px] font-mono border-t border-black/5 dark:border-white/10">
                <span class="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Default Saved Address
                </span>
                <span class="text-indigo-500 font-bold">BLR Kempegowda Air Hub • Free Express</span>
              </div>
            </div>

            <!-- OPTION B: NEW ADDRESS ENTRY FORM (When no saved address, or clicked change) -->
            <div id="new-address-form" class="p-3.5 rounded-2xl theme-elevated border border-black/10 dark:border-white/10 space-y-3 hidden">
              
              <div class="flex items-center justify-between pb-1 border-b border-black/5 dark:border-white/10">
                <span class="font-bold text-xs theme-heading flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-indigo-500 notranslate" translate="no">pin_drop</span>
                  <span>Enter Delivery Address</span>
                </span>
                <button type="button" id="btn-cancel-new-addr" onclick="window.toggleChangeAddress(false)" class="text-[11px] text-slate-400 hover:text-white hidden cursor-pointer">
                  Cancel &amp; Use Saved
                </button>
              </div>

              <!-- 1-Click 100% Free Geolocation Auto-Detect Banner -->
              <div class="p-3 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-emerald-500/10 to-teal-500/10 border border-indigo-500/30 flex items-center justify-between gap-3 shadow-xs">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500/20 to-emerald-500/20 text-indigo-500 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-base notranslate" translate="no">my_location</span>
                  </div>
                  <div class="min-w-0 text-left">
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-xs theme-heading" id="geo-status-title">Fast Courier Dispatch</span>
                      <span id="geo-status-badge" class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        100% Free GPS &amp; IP
                      </span>
                    </div>
                    <p class="text-[10px] theme-muted truncate" id="geo-status-desc">Click button to auto-detect location and populate Country, City &amp; Pincode.</p>
                  </div>
                </div>
                <button type="button" onclick="window.autoDetectUserGeolocation()" id="btn-auto-detect-geo" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 via-emerald-600 to-teal-600 hover:brightness-110 active:scale-95 text-white transition-all flex items-center gap-1 shrink-0 cursor-pointer shadow-md">
                  <span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>
                  <span id="btn-auto-detect-text">Auto-Detect 📍</span>
                </button>
              </div>

              <!-- Country & 6-Digit Pincode Dropdown Menu -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div class="space-y-1">
                  <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                    <span>Country (Menu List) *</span>
                    <span class="text-[9px] text-emerald-500 font-mono">Domestic 0% Take</span>
                  </label>
                  <select id="buyer-country" onchange="window.handleCountryChange(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-medium">
                    <option value="IN" selected>India 🇮🇳 (+91) — Sovereign Domestic</option>
                    <option value="AE">United Arab Emirates 🇦🇪 (+971)</option>
                    <option value="US">United States 🇺🇸 (+1)</option>
                    <option value="GB">United Kingdom 🇬🇧 (+44)</option>
                    <option value="SG">Singapore 🇸🇬 (+65)</option>
                    <option value="CA">Canada 🇨🇦 (+1)</option>
                    <option value="AU">Australia 🇦🇺 (+61)</option>
                    <option value="DE">Germany 🇩🇪 (+49)</option>
                    <option value="SA">Saudi Arabia 🇸🇦 (+966)</option>
                    <option value="MY">Malaysia 🇲🇾 (+60)</option>
                    <option value="QA">Qatar 🇶🇦 (+974)</option>
                    <option value="JP">Japan 🇯🇵 (+81)</option>
                  </select>
                </div>

                <div class="space-y-1">
                  <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                    <span>6-Digit Pincode (Menu &amp; Lookup) *</span>
                    <span id="pincode-hub-indicator" class="text-[9px] text-emerald-500 font-mono">Air Cargo Hub Active</span>
                  </label>
                  <select id="buyer-pincode-select" onchange="window.handlePincodeSelect(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-mono font-bold">
                    <option value="560038" selected>560038 - Indiranagar, Bengaluru (KA)</option>
                    <option value="560001">560001 - Bengaluru G.P.O. / MG Road (KA)</option>
                    <option value="302001">302001 - Jaipur G.P.O. / M.I. Road (RJ)</option>
                    <option value="302017">302017 - Malviya Nagar &amp; Jagatpura (RJ)</option>
                    <option value="400001">400001 - Fort &amp; Colaba, Mumbai (MH)</option>
                    <option value="400013">400013 - Lower Parel, Mumbai (MH)</option>
                    <option value="110001">110001 - Connaught Place, New Delhi (DL)</option>
                    <option value="110016">110016 - Hauz Khas, New Delhi (DL)</option>
                    <option value="600001">600001 - George Town, Chennai (TN)</option>
                    <option value="700001">700001 - BBD Bagh, Kolkata (WB)</option>
                    <option value="500001">500001 - Abids, Hyderabad (TG)</option>
                    <option value="380001">380001 - Bhadra, Ahmedabad (GJ)</option>
                    <option value="411001">411001 - Pune G.P.O. &amp; Camp (MH)</option>
                    <option value="682001">682001 - Fort Kochi &amp; Marine Drive (KL)</option>
                    <option value="226001">226001 - Hazratganj, Lucknow (UP)</option>
                    <option value="160017">160017 - Sector 17, Chandigarh (CH)</option>
                  </select>
                  <input id="buyer-pincode" type="hidden" value="560038">
                </div>
              </div>

              <!-- City Dropdown Menu & State -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div class="space-y-1">
                  <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                    <span>City (Select from Menu) *</span>
                    <span class="text-[9px] text-indigo-500">50+ Commercial Hubs</span>
                  </label>
                  <select id="buyer-city-select" onchange="window.handleCitySelect(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-medium">
                    <option value="Jaipur">Jaipur (Rajasthan)</option>
                    <option value="Bengaluru" selected>Bengaluru (Karnataka)</option>
                    <option value="Mumbai">Mumbai (Maharashtra)</option>
                    <option value="New Delhi">New Delhi (Delhi NCR)</option>
                    <option value="Ahmedabad">Ahmedabad (Gujarat)</option>
                    <option value="Chandigarh">Chandigarh (Punjab/Haryana)</option>
                    <option value="Chennai">Chennai (Tamil Nadu)</option>
                    <option value="Coimbatore">Coimbatore (Tamil Nadu)</option>
                    <option value="Dehradun">Dehradun (Uttarakhand)</option>
                    <option value="Gurugram">Gurugram (Haryana)</option>
                    <option value="Guwahati">Guwahati (Assam)</option>
                    <option value="Hyderabad">Hyderabad (Telangana)</option>
                    <option value="Indore">Indore (Madhya Pradesh)</option>
                    <option value="Kochi">Kochi (Kerala)</option>
                    <option value="Kolkata">Kolkata (West Bengal)</option>
                    <option value="Lucknow">Lucknow (Uttar Pradesh)</option>
                    <option value="Mysuru">Mysuru (Karnataka)</option>
                    <option value="Nagpur">Nagpur (Maharashtra)</option>
                    <option value="Noida">Noida (Uttar Pradesh)</option>
                    <option value="Patna">Patna (Bihar)</option>
                    <option value="Pune">Pune (Maharashtra)</option>
                    <option value="Surat">Surat (Gujarat)</option>
                    <option value="Udaipur">Udaipur (Rajasthan)</option>
                    <option value="Varanasi">Varanasi (Uttar Pradesh)</option>
                    <option value="Visakhapatnam">Visakhapatnam (Andhra Pradesh)</option>
                  </select>
                  <input id="buyer-city" type="hidden" value="Bengaluru">
                </div>

                <div class="space-y-1">
                  <label class="font-semibold theme-muted uppercase text-[10px]">State</label>
                  <input id="buyer-state" type="text" value="Karnataka" readonly class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] theme-heading focus:outline-none font-semibold cursor-not-allowed">
                </div>
              </div>

              <!-- Street Delivery Address -->
              <div class="space-y-1 text-xs">
                <label class="font-semibold theme-muted uppercase text-[10px]">Delivery Street Address (House / Flat No., Landmark) *</label>
                <input id="buyer-address" type="text" placeholder="e.g. Flat 402, Lotus Grand, MG Road" value="402, Lotus Grand, MG Road" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-medium">
              </div>

              <!-- Save Address Checkbox -->
              <div class="flex items-center gap-2 pt-1 text-xs">
                <input id="buyer-save-addr-chk" type="checkbox" checked class="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer">
                <label for="buyer-save-addr-chk" class="theme-heading text-xs cursor-pointer select-none">
                  Save this address to my account Address Book for future 1-click orders
                </label>
              </div>

              <!-- Regional Transit Hub Indicator Banner -->
              <div id="geo-hub-routing-box" class="p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center justify-between text-[11px] theme-muted font-mono">
                <span class="flex items-center gap-1.5 text-slate-400">
                  <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">local_shipping</span>
                  <span>Carrier Routing:</span>
                </span>
                <span class="font-bold text-emerald-600 dark:text-emerald-400" id="geo-hub-name">BLR Kempegowda Air Hub &bull; Free Express</span>
              </div>

            </div>

          </div>

        </div>\n\n`;

html = html.substring(0, startIndex) + newModalStagesHtml + html.substring(endIndex);

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully replaced checkout modal HTML markup!');

