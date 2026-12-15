const fs = require('fs');
const path = require('path');

// 1. INJECT INTO stitch-designs/landing_page.html
const landingPath = path.join(__dirname, '..', 'stitch-designs', 'landing_page.html');
let landingHtml = fs.readFileSync(landingPath, 'utf8');

console.log('Patching landing_page.html with Geolocation & Dropdowns...');

// Target: guest checkout form block
const oldGuestBlock = `          <!-- TAB CONTENT A: GUEST CHECKOUT FORM -->
          <div id="checkout-tab-guest" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Full Name *</label>
                <input id="guest-name" type="text" placeholder="e.g. Arjun Sharma" value="Arjun Sharma" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500">
              </div>

              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Email Address (For Tax Invoice &amp; Tracking) *</label>
                <input id="guest-email" type="email" placeholder="e.g. arjun.sharma@example.com" value="arjun.sharma@example.com" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Mobile Number (+91 WhatsApp Alerts) *</label>
                <input id="guest-phone" type="tel" placeholder="+91 98765 43210" value="+91 98765 43210" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-mono">
              </div>

              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Pincode (Auto-Detects City &amp; State) *</label>
                <input id="guest-pincode" type="text" placeholder="e.g. 560038" value="560038" maxlength="6" oninput="window.handlePincodeAutoLookup(this.value)" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-mono">
              </div>
            </div>

            <div class="space-y-1 text-xs">
              <label class="font-semibold theme-muted uppercase text-[10px]">Delivery Street Address (House / Flat No., Landmark) *</label>
              <input id="guest-address" type="text" placeholder="e.g. Flat 402, Lotus Grand, MG Road" value="402, Lotus Grand, MG Road" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500">
            </div>

            <div class="grid grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">City</label>
                <input id="guest-city" type="text" value="Bengaluru" class="w-full px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none">
              </div>
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">State</label>
                <input id="guest-state" type="text" value="Karnataka" class="w-full px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none">
              </div>
            </div>
          </div>`;

const newGuestBlock = `          <!-- TAB CONTENT A: GUEST CHECKOUT FORM (WITH 100% FREE GEOLOCATION & COMPREHENSIVE DROPDOWNS) -->
          <div id="checkout-tab-guest" class="space-y-3.5">
            
            <!-- 1-Click 100% Free Geolocation Auto-Detect Banner -->
            <div class="p-3 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-emerald-500/10 to-teal-500/10 border border-indigo-500/30 flex items-center justify-between gap-3 shadow-sm">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/20 to-emerald-500/20 text-indigo-500 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-lg notranslate" translate="no">my_location</span>
                </div>
                <div class="min-w-0 text-left">
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-xs theme-heading" id="geo-status-title">Fast Courier Dispatch</span>
                    <span id="geo-status-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      100% Free GPS &amp; IP
                    </span>
                  </div>
                  <p class="text-[11px] theme-muted truncate" id="geo-status-desc">Click button to auto-detect your location and fill Country, City &amp; Pincode.</p>
                </div>
              </div>
              <button type="button" onclick="window.autoDetectUserGeolocation()" id="btn-auto-detect-geo" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 via-emerald-600 to-teal-600 hover:brightness-110 active:scale-95 text-white transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md">
                <span class="material-symbols-outlined text-sm notranslate" translate="no">near_me</span>
                <span id="btn-auto-detect-text">Auto-Detect 📍</span>
              </button>
            </div>

            <!-- Row 1: Country & Full Name -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                  <span>Country (100% Free Populated) *</span>
                  <span class="text-[9px] text-emerald-500 font-mono">Domestic 0% Take Rate</span>
                </label>
                <select id="guest-country" onchange="window.handleCountryChange(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-medium">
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
                <label class="font-semibold theme-muted uppercase text-[10px]">Full Name *</label>
                <input id="guest-name" type="text" placeholder="e.g. Arjun Sharma" value="Arjun Sharma" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-medium">
              </div>
            </div>

            <!-- Row 2: Email & Mobile Number -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Email Address (For Tax Invoice &amp; Tracking) *</label>
                <input id="guest-email" type="email" placeholder="e.g. arjun.sharma@example.com" value="arjun.sharma@example.com" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-medium">
              </div>

              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Mobile Number (+91 WhatsApp Alerts) *</label>
                <input id="guest-phone" type="tel" placeholder="+91 98765 43210" value="+91 98765 43210" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-mono">
              </div>
            </div>

            <!-- Row 3: City Dropdown Menu & 6-Digit Pincode Dropdown Menu (Auto-Linked) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                  <span>City (Select from Menu or Type) *</span>
                  <span class="text-[9px] text-indigo-500">50+ Commercial Hubs</span>
                </label>
                <div class="relative">
                  <select id="guest-city-select" onchange="window.handleCitySelect(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-medium">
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
                  <input id="guest-city" type="hidden" value="Bengaluru">
                </div>
              </div>

              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px] flex items-center justify-between">
                  <span>6-Digit Pincode (Menu &amp; Lookup) *</span>
                  <span id="pincode-hub-indicator" class="text-[9px] text-emerald-500 font-mono">Air Cargo Hub Active</span>
                </label>
                <div class="flex gap-2">
                  <select id="guest-pincode-select" onchange="window.handlePincodeSelect(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 cursor-pointer font-mono font-bold">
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
                  <input id="guest-pincode" type="hidden" value="560038">
                </div>
              </div>
            </div>

            <!-- Row 4: Street Delivery Address & State -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div class="sm:col-span-2 space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">Delivery Street Address (House / Flat No., Landmark) *</label>
                <input id="guest-address" type="text" placeholder="e.g. Flat 402, Lotus Grand, MG Road" value="402, Lotus Grand, MG Road" required class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-slate-900 theme-heading focus:outline-none focus:border-indigo-500 font-medium">
              </div>

              <div class="space-y-1">
                <label class="font-semibold theme-muted uppercase text-[10px]">State</label>
                <input id="guest-state" type="text" value="Karnataka" readonly class="w-full px-3.5 py-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] theme-heading focus:outline-none font-semibold cursor-not-allowed">
              </div>
            </div>

            <!-- Regional Transit Hub Indicator Banner -->
            <div id="geo-hub-routing-box" class="p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center justify-between text-[11px] theme-muted font-mono">
              <span class="flex items-center gap-1.5 text-slate-400">
                <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no">local_shipping</span>
                <span>Carrier Routing:</span>
              </span>
              <span class="font-bold text-emerald-600 dark:text-emerald-400" id="geo-hub-name">BLR Kempegowda Air Hub &bull; Free Express</span>
            </div>

          </div>`;

if (landingHtml.includes(oldGuestBlock)) {
  landingHtml = landingHtml.replace(oldGuestBlock, newGuestBlock);
  console.log('✓ Successfully injected Geolocation & Dropdowns markup into landing_page.html!');
} else {
  console.warn('⚠️ Could not match exact oldGuestBlock, checking via index bounds');
  const startIdx = landingHtml.indexOf('<div id="checkout-tab-guest"');
  if (startIdx !== -1) {
    const endIdx = landingHtml.indexOf('<!-- TAB CONTENT B: BUYER LOGIN FORM', startIdx);
    if (endIdx !== -1) {
      landingHtml = landingHtml.substring(0, startIdx) + newGuestBlock + '\n\n          ' + landingHtml.substring(endIdx);
      console.log('✓ Replaced guest checkout block via index bounds!');
    }
  }
}

// 2. INJECT CLIENT-SIDE GEOLOCATION & DROPDOWN CONTROLLERS SCRIPT
const geoScript = `
      // =========================================================================
      // 19. 100% FREE GEOLOCATION & COMPREHENSIVE ADDRESS DROPDOWN ENGINE
      // =========================================================================
      const INDIAN_CITIES_REGISTRY = {
        "Jaipur": { state: "Rajasthan", defaultPincode: "302001", hub: "JAI Air Cargo Hub", area: "Jaipur G.P.O. / M.I. Road" },
        "Bengaluru": { state: "Karnataka", defaultPincode: "560038", hub: "BLR Kempegowda Air Hub", area: "Indiranagar & HAL 2nd Stage" },
        "Mumbai": { state: "Maharashtra", defaultPincode: "400001", hub: "BOM Chhatrapati Shivaji Air Hub", area: "Fort & Colaba G.P.O." },
        "New Delhi": { state: "Delhi", defaultPincode: "110001", hub: "DEL IGI Cargo City", area: "Connaught Place" },
        "Ahmedabad": { state: "Gujarat", defaultPincode: "380001", hub: "AMD Sardar Patel Air Hub", area: "Bhadra & Ashram Road" },
        "Chandigarh": { state: "Chandigarh", defaultPincode: "160017", hub: "IXC Shaheed Bhagat Singh Air Hub", area: "Sector 17 Commercial City Centre" },
        "Chennai": { state: "Tamil Nadu", defaultPincode: "600001", hub: "MAA Meenambakkam Air Cargo", area: "George Town & Chennai G.P.O." },
        "Coimbatore": { state: "Tamil Nadu", defaultPincode: "641001", hub: "CJB Peelamedu Air Terminal", area: "Town Hall & Textile Corridor" },
        "Dehradun": { state: "Uttarakhand", defaultPincode: "248001", hub: "DED Jolly Grant Air Terminal", area: "Rajpur Road & Clock Tower" },
        "Gurugram": { state: "Haryana", defaultPincode: "122001", hub: "DEL IGI Cargo City", area: "Cyber City & DLF" },
        "Guwahati": { state: "Assam", defaultPincode: "781001", hub: "GAU Lokpriya Gopinath Air Hub", area: "Pan Bazaar & Fancy Bazaar" },
        "Hyderabad": { state: "Telangana", defaultPincode: "500001", hub: "HYD Shamshabad RGIA Air Cargo", area: "Abids & Hyderabad G.P.O." },
        "Indore": { state: "Madhya Pradesh", defaultPincode: "452001", hub: "IDR Devi Ahilyabai Air Hub", area: "Rajwada & Vijay Nagar" },
        "Kochi": { state: "Kerala", defaultPincode: "682001", hub: "COK Nedumbassery Air Cargo", area: "Fort Kochi & Marine Drive" },
        "Kolkata": { state: "West Bengal", defaultPincode: "700001", hub: "CCU Netaji Subhash Air Cargo", area: "BBD Bagh & Kolkata G.P.O." },
        "Lucknow": { state: "Uttar Pradesh", defaultPincode: "226001", hub: "LKO Chaudhary Charan Singh Air Hub", area: "Hazratganj & Gomti Nagar" },
        "Mysuru": { state: "Karnataka", defaultPincode: "570001", hub: "MYQ Express Hub", area: "Mysore Palace & Devaraja Market" },
        "Nagpur": { state: "Maharashtra", defaultPincode: "440001", hub: "NAG MIHAN Logistic Air Hub", area: "Zero Mile Central India Hub" },
        "Noida": { state: "Uttar Pradesh", defaultPincode: "201301", hub: "DEL IGI Cargo City", area: "Sector 18 & Film City" },
        "Patna": { state: "Bihar", defaultPincode: "800001", hub: "PAT Jay Prakash Air Hub", area: "Gandhi Maidan & Fraser Road" },
        "Pune": { state: "Maharashtra", defaultPincode: "411001", hub: "PNQ Lohegaon Air Cargo", area: "Pune G.P.O. & Camp" },
        "Surat": { state: "Gujarat", defaultPincode: "395001", hub: "STV Surat Air Terminal", area: "Diamond & Textile Bourse" },
        "Udaipur": { state: "Rajasthan", defaultPincode: "313001", hub: "UDR Air Cargo", area: "City Palace & Lake Pichola" },
        "Varanasi": { state: "Uttar Pradesh", defaultPincode: "221001", hub: "VNS Lal Bahadur Shastri Air Hub", area: "Kashi Ghats & Vishwanath Dham" },
        "Visakhapatnam": { state: "Andhra Pradesh", defaultPincode: "530001", hub: "VTZ Coastal Air Terminal", area: "Port Area & Beach Road" }
      };

      const INDIAN_PINCODES_REGISTRY = {
        "302001": { city: "Jaipur", state: "Rajasthan", area: "Jaipur G.P.O. / M.I. Road", hub: "JAI Air Cargo Hub" },
        "302017": { city: "Jaipur", state: "Rajasthan", area: "Malviya Nagar & Jagatpura", hub: "JAI Air Cargo Hub" },
        "560038": { city: "Bengaluru", state: "Karnataka", area: "Indiranagar & HAL 2nd Stage", hub: "BLR Kempegowda Air Hub" },
        "560001": { city: "Bengaluru", state: "Karnataka", area: "Bengaluru G.P.O. / MG Road", hub: "BLR Kempegowda Air Hub" },
        "400001": { city: "Mumbai", state: "Maharashtra", area: "Fort & Colaba G.P.O.", hub: "BOM Chhatrapati Shivaji Air Hub" },
        "400013": { city: "Mumbai", state: "Maharashtra", area: "Lower Parel & Worli", hub: "BOM Chhatrapati Shivaji Air Hub" },
        "110001": { city: "New Delhi", state: "Delhi", area: "Connaught Place", hub: "DEL IGI Cargo City" },
        "110016": { city: "New Delhi", state: "Delhi", area: "Hauz Khas & Green Park", hub: "DEL IGI Cargo City" },
        "600001": { city: "Chennai", state: "Tamil Nadu", area: "George Town & Chennai G.P.O.", hub: "MAA Meenambakkam Air Cargo" },
        "700001": { city: "Kolkata", state: "West Bengal", area: "BBD Bagh & Kolkata G.P.O.", hub: "CCU Netaji Subhash Air Cargo" },
        "500001": { city: "Hyderabad", state: "Telangana", area: "Abids & Hyderabad G.P.O.", hub: "HYD Shamshabad RGIA Air Cargo" },
        "380001": { city: "Ahmedabad", state: "Gujarat", area: "Bhadra & Ashram Road", hub: "AMD Sardar Patel Air Hub" },
        "411001": { city: "Pune", state: "Maharashtra", area: "Pune G.P.O. & Camp", hub: "PNQ Lohegaon Air Cargo" },
        "682001": { city: "Kochi", state: "Kerala", area: "Fort Kochi & Marine Drive", hub: "COK Nedumbassery Air Cargo" },
        "226001": { city: "Lucknow", state: "Uttar Pradesh", area: "Hazratganj & Gomti Nagar", hub: "LKO Chaudhary Charan Singh Air Hub" },
        "160017": { city: "Chandigarh", state: "Chandigarh", area: "Sector 17 Commercial City Centre", hub: "IXC Shaheed Bhagat Singh Air Hub" }
      };

      // 1. 100% Free Geolocation Auto-Detection
      window.autoDetectUserGeolocation = async function () {
        const btn = document.getElementById("btn-auto-detect-geo");
        const btnText = document.getElementById("btn-auto-detect-text");
        const badge = document.getElementById("geo-status-badge");
        const desc = document.getElementById("geo-status-desc");

        if (btnText) btnText.innerText = "Locating GPS...";
        if (badge) {
          badge.className = "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 animate-pulse";
          badge.innerText = "Querying Free Satellites & IP...";
        }

        // Strategy A: HTML5 Browser Geolocation API (100% Free)
        if ("geolocation" in navigator) {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              const lat = pos.coords.latitude;
              const lon = pos.coords.longitude;
              try {
                // Call backend reverse geocode (OpenStreetMap Nominatim Proxy)
                const res = await fetch("/api/geo/reverse?lat=" + lat + "&lon=" + lon);
                if (res.ok) {
                  const data = await res.json();
                  applyDetectedLocation(data);
                  return;
                }
              } catch (e) {
                console.warn("[GeoGPS] Fallback to IP detect:", e);
              }
              fallbackToIpDetect();
            },
            (err) => {
              console.warn("[GeoGPS] Permission denied or unavailable, using free IP API:", err.message);
              fallbackToIpDetect();
            },
            { timeout: 4000, maximumAge: 60000 }
          );
        } else {
          fallbackToIpDetect();
        }

        async function fallbackToIpDetect() {
          try {
            const res = await fetch("/api/geo/detect");
            if (res.ok) {
              const data = await res.json();
              applyDetectedLocation(data);
              return;
            }
          } catch (e) {
            console.warn("[GeoIP] Backend detect failed, applying default hub:", e);
          }
          // Local instant fallback
          applyDetectedLocation({
            city: "Jaipur",
            state: "Rajasthan",
            pincode: "302001",
            country: "India",
            countryCode: "IN",
            hub: "JAI Air Cargo Hub"
          });
        }

        function applyDetectedLocation(data) {
          const city = data.city || "Jaipur";
          const state = data.state || "Rajasthan";
          const pin = data.pincode || "302001";
          const country = data.country || "India";
          const hub = data.hub || (city + " Express Hub");

          // Update Hidden & Display inputs
          const cityHidden = document.getElementById("guest-city");
          const citySelect = document.getElementById("guest-city-select");
          const pinHidden = document.getElementById("guest-pincode");
          const pinSelect = document.getElementById("guest-pincode-select");
          const stateInput = document.getElementById("guest-state");
          const countrySelect = document.getElementById("guest-country");
          const hubEl = document.getElementById("geo-hub-name");

          if (cityHidden) cityHidden.value = city;
          if (pinHidden) pinHidden.value = pin;
          if (stateInput) stateInput.value = state;
          if (hubEl) hubEl.innerHTML = hub + " &bull; <span class='text-emerald-500'>Free Express</span>";

          // Sync City Dropdown
          if (citySelect) {
            let matched = false;
            for (let i = 0; i < citySelect.options.length; i++) {
              if (citySelect.options[i].value.toLowerCase() === city.toLowerCase()) {
                citySelect.selectedIndex = i;
                matched = true;
                break;
              }
            }
            if (!matched) {
              const opt = new Option(city + " (" + state + ")", city, true, true);
              citySelect.add(opt, 0);
              citySelect.selectedIndex = 0;
            }
          }

          // Sync Pincode Dropdown
          if (pinSelect) {
            let matched = false;
            for (let i = 0; i < pinSelect.options.length; i++) {
              if (pinSelect.options[i].value === pin) {
                pinSelect.selectedIndex = i;
                matched = true;
                break;
              }
            }
            if (!matched) {
              const opt = new Option(pin + " - " + city + " (" + state + ")", pin, true, true);
              pinSelect.add(opt, 0);
              pinSelect.selectedIndex = 0;
            }
          }

          if (countrySelect) {
            countrySelect.value = (data.countryCode || "IN").toUpperCase();
          }

          // Update UI badge & toast
          if (btnText) btnText.innerText = "Auto-Detect 📍";
          if (badge) {
            badge.className = "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30";
            badge.innerText = "✓ " + city + ", " + state + " (" + pin + ")";
          }
          if (desc) {
            desc.innerText = "📍 Auto-detected location populated into Country, City, State, and Pincode.";
          }

          window.sellerShowToast("📍 Geolocation Auto-Detected: " + city + ", " + state + " (" + pin + ")", "pin_drop");
        }
      };

      // 2. City Dropdown Change Handler
      window.handleCitySelect = function (cityName) {
        const reg = INDIAN_CITIES_REGISTRY[cityName];
        const stateInput = document.getElementById("guest-state");
        const cityHidden = document.getElementById("guest-city");
        const pinHidden = document.getElementById("guest-pincode");
        const pinSelect = document.getElementById("guest-pincode-select");
        const hubEl = document.getElementById("geo-hub-name");

        if (cityHidden) cityHidden.value = cityName;

        if (reg) {
          if (stateInput) stateInput.value = reg.state;
          if (pinHidden) pinHidden.value = reg.defaultPincode;
          if (hubEl) hubEl.innerHTML = reg.hub + " &bull; <span class='text-emerald-500'>Free Express</span>";

          // Select matching pincode
          if (pinSelect) {
            let matched = false;
            for (let i = 0; i < pinSelect.options.length; i++) {
              if (pinSelect.options[i].value === reg.defaultPincode) {
                pinSelect.selectedIndex = i;
                matched = true;
                break;
              }
            }
            if (!matched) {
              const opt = new Option(reg.defaultPincode + " - " + cityName + " (" + reg.state + ")", reg.defaultPincode, true, true);
              pinSelect.add(opt, 0);
              pinSelect.selectedIndex = 0;
            }
          }

          window.sellerShowToast("City selected: " + cityName + ", " + reg.state + " (Pin " + reg.defaultPincode + ")", "location_city");
        }
      };

      // 3. Pincode Dropdown Change Handler
      window.handlePincodeSelect = function (pincode) {
        const pin = String(pincode).trim();
        const pinHidden = document.getElementById("guest-pincode");
        const cityHidden = document.getElementById("guest-city");
        const citySelect = document.getElementById("guest-city-select");
        const stateInput = document.getElementById("guest-state");
        const hubEl = document.getElementById("geo-hub-name");

        if (pinHidden) pinHidden.value = pin;

        const reg = INDIAN_PINCODES_REGISTRY[pin];
        if (reg) {
          if (cityHidden) cityHidden.value = reg.city;
          if (stateInput) stateInput.value = reg.state;
          if (hubEl) hubEl.innerHTML = reg.hub + " &bull; <span class='text-emerald-500'>Free Express</span>";

          if (citySelect) {
            for (let i = 0; i < citySelect.options.length; i++) {
              if (citySelect.options[i].value.toLowerCase() === reg.city.toLowerCase()) {
                citySelect.selectedIndex = i;
                break;
              }
            }
          }
          window.sellerShowToast("Pincode " + pin + " mapped to " + reg.city + ", " + reg.state, "pin_drop");
        }
      };

      // 4. Country Change Handler
      window.handleCountryChange = function (countryCode) {
        const phoneInput = document.getElementById("guest-phone");
        if (countryCode === "IN") {
          if (phoneInput && !phoneInput.value.startsWith("+91")) phoneInput.value = "+91 98765 43210";
          window.sellerShowToast("🇮🇳 India selected: 0% Platform Commission Sovereign Gateway", "verified");
        } else if (countryCode === "AE") {
          if (phoneInput) phoneInput.value = "+971 50 123 4567";
          window.sellerShowToast("🇦🇪 UAE selected: Dubai Global Air Cargo Active", "flight_takeoff");
        } else if (countryCode === "US") {
          if (phoneInput) phoneInput.value = "+1 (555) 019-2834";
          window.sellerShowToast("🇺🇸 USA selected: Global Express Air Transit", "flight_takeoff");
        } else if (countryCode === "GB") {
          if (phoneInput) phoneInput.value = "+44 7911 123456";
          window.sellerShowToast("🇬🇧 UK selected: London Heathrow Direct Cargo", "flight_takeoff");
        } else {
          window.sellerShowToast("International delivery route enabled", "public");
        }
      };
`;

// Insert the new script right before the closing </script>
const scriptCloseIdx = landingHtml.lastIndexOf('</script>');
if (scriptCloseIdx !== -1) {
  landingHtml = landingHtml.substring(0, scriptCloseIdx) + '\n' + geoScript + '\n    ' + landingHtml.substring(scriptCloseIdx);
  console.log('✓ Successfully injected Geolocation & Address controller functions into landing_page.html!');
}

fs.writeFileSync(landingPath, landingHtml, 'utf8');
console.log('Saved updated stitch-designs/landing_page.html!');

