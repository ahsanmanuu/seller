const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'storefront_home.html');
let html = fs.readFileSync(filePath, 'utf8');

console.log('Patching storefront_home.html with Geolocation & Dropdowns...');

const oldFormStart = `<form id="address-modal-form" onsubmit="window.saveAddressFromModal(event)" class="space-y-3.5 text-xs">
      <input type="hidden" id="address-modal-id">
      
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Recipient Name</label>
          <input type="text" id="address-modal-name" placeholder="Full Name" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium" required>
        </div>
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Contact Phone (+91)</label>
          <input type="tel" id="address-modal-phone" placeholder="10-digit mobile" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono" required>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Pincode (Auto-Lookup)</label>
          <input type="text" id="address-modal-pincode" oninput="window.lookupPincode(this.value)" maxlength="6" placeholder="302001" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono font-bold" required>
          <span id="pincode-status-text" class="text-[10px] text-primary mt-0.5 block font-mono"></span>
        </div>
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">City</label>
          <input type="text" id="address-modal-city" placeholder="Jaipur" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
        </div>
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">State</label>
          <input type="text" id="address-modal-state" placeholder="Rajasthan" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
        </div>
      </div>`;

const newFormStart = `<form id="address-modal-form" onsubmit="window.saveAddressFromModal(event)" class="space-y-3.5 text-xs">
      <input type="hidden" id="address-modal-id">
      
      <!-- 1-Click 100% Free Geolocation Auto-Detect Banner -->
      <div class="p-3 rounded-2xl bg-gradient-to-r from-primary/10 via-surface-container-high to-primary/5 border border-primary/30 flex items-center justify-between gap-3 shadow-sm">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-primary/20 text-primary border border-primary/30 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">near_me</span>
          </div>
          <div class="min-w-0 text-left">
            <div class="flex items-center gap-2">
              <span class="font-bold text-xs text-on-surface">GPS &amp; IP Geolocation</span>
              <span id="addr-geo-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/20 text-primary border border-primary/30">
                100% Free API
              </span>
            </div>
            <p class="text-[11px] text-on-surface-variant truncate" id="addr-geo-desc">Auto-detect your location to populate Country, City &amp; Pincode.</p>
          </div>
        </div>
        <button type="button" onclick="window.autoDetectAddressModalGeolocation()" id="btn-addr-auto-detect" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">my_location</span>
          <span id="btn-addr-detect-text">Auto-Detect 📍</span>
        </button>
      </div>

      <!-- Row 1: Country & Recipient Name -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Country (100% Free Populated)</label>
          <select id="address-modal-country" onchange="window.handleAddressCountryChange(this.value)" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium cursor-pointer">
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
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Recipient Name</label>
          <input type="text" id="address-modal-name" placeholder="Full Name" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium" required>
        </div>
      </div>

      <!-- Row 2: Phone & Contact -->
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Contact Phone (+91 WhatsApp Dispatch Alerts)</label>
        <input type="tel" id="address-modal-phone" placeholder="10-digit mobile" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono" required>
      </div>

      <!-- Row 3: City Dropdown Menu & 6-Digit Pincode Dropdown Menu -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1 flex items-center justify-between">
            <span>City (Select from Menu or Type)</span>
            <span class="text-[9px] text-primary">50+ Commercial Hubs</span>
          </label>
          <div class="relative">
            <select id="address-modal-city-select" onchange="window.handleAddressCitySelect(this.value)" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all cursor-pointer font-medium">
              <option value="Jaipur" selected>Jaipur (Rajasthan)</option>
              <option value="Bengaluru">Bengaluru (Karnataka)</option>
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
            <input type="hidden" id="address-modal-city" value="Jaipur">
          </div>
        </div>

        <div>
          <label class="block text-on-surface-variant font-semibold mb-1 flex items-center justify-between">
            <span>6-Digit Pincode (Menu &amp; Lookup)</span>
            <span id="addr-hub-indicator" class="text-[9px] text-primary font-mono">Air Cargo Active</span>
          </label>
          <div class="relative">
            <select id="address-modal-pincode-select" onchange="window.handleAddressPincodeSelect(this.value)" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all cursor-pointer font-mono font-bold">
              <option value="302001" selected>302001 - Jaipur G.P.O. / M.I. Road (RJ)</option>
              <option value="302017">302017 - Malviya Nagar &amp; Jagatpura (RJ)</option>
              <option value="560038">560038 - Indiranagar, Bengaluru (KA)</option>
              <option value="560001">560001 - Bengaluru G.P.O. / MG Road (KA)</option>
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
            <input type="hidden" id="address-modal-pincode" value="302001">
          </div>
        </div>
      </div>

      <!-- Row 4: State -->
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">State / Province</label>
        <input type="text" id="address-modal-state" placeholder="Rajasthan" value="Rajasthan" readonly class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none font-semibold cursor-not-allowed">
      </div>`;

if (html.includes(oldFormStart)) {
  html = html.replace(oldFormStart, newFormStart);
  console.log('✓ Successfully patched address modal form in storefront_home.html!');
} else {
  console.warn('⚠️ Could not match exact oldFormStart in storefront_home.html, trying index-based replace');
  const startIdx = html.indexOf('<form id="address-modal-form"');
  if (startIdx !== -1) {
    const endIdx = html.indexOf('<div>\n        <label class="block text-on-surface-variant font-semibold mb-1">House / Flat', startIdx);
    if (endIdx !== -1) {
      html = html.substring(0, startIdx) + newFormStart + '\n\n      ' + html.substring(endIdx);
      console.log('✓ Replaced address modal form via index bounds!');
    }
  }
}

// Add client-side controllers into storefront_home.html
const storefrontGeoScript = `
    // 100% Free Geolocation & Dropdown Controller for Storefront Customer Portal
    window.autoDetectAddressModalGeolocation = async function () {
      const btnText = document.getElementById("btn-addr-detect-text");
      const badge = document.getElementById("addr-geo-badge");
      const desc = document.getElementById("addr-geo-desc");

      if (btnText) btnText.innerText = "Locating GPS...";
      if (badge) {
        badge.className = "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 animate-pulse";
        badge.innerText = "Querying Free Satellites & IP...";
      }

      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            try {
              const res = await fetch("/api/geo/reverse?lat=" + lat + "&lon=" + lon);
              if (res.ok) {
                const data = await res.json();
                applyStorefrontLocation(data);
                return;
              }
            } catch (e) {}
            fallbackStorefrontIp();
          },
          () => fallbackStorefrontIp(),
          { timeout: 4000 }
        );
      } else {
        fallbackStorefrontIp();
      }

      async function fallbackStorefrontIp() {
        try {
          const res = await fetch("/api/geo/detect");
          if (res.ok) {
            const data = await res.json();
            applyStorefrontLocation(data);
            return;
          }
        } catch (e) {}
        applyStorefrontLocation({ city: "Jaipur", state: "Rajasthan", pincode: "302001", hub: "JAI Air Cargo Hub" });
      }

      function applyStorefrontLocation(data) {
        const city = data.city || "Jaipur";
        const state = data.state || "Rajasthan";
        const pin = data.pincode || "302001";
        const hub = data.hub || (city + " Express Hub");

        const cityHidden = document.getElementById("address-modal-city");
        const citySelect = document.getElementById("address-modal-city-select");
        const pinHidden = document.getElementById("address-modal-pincode");
        const pinSelect = document.getElementById("address-modal-pincode-select");
        const stateInput = document.getElementById("address-modal-state");
        const hubEl = document.getElementById("addr-hub-indicator");

        if (cityHidden) cityHidden.value = city;
        if (pinHidden) pinHidden.value = pin;
        if (stateInput) stateInput.value = state;
        if (hubEl) hubEl.innerText = hub;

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

        if (btnText) btnText.innerText = "Auto-Detect 📍";
        if (badge) {
          badge.className = "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/20 text-primary border border-primary/30";
          badge.innerText = "✓ " + city + ", " + state + " (" + pin + ")";
        }
        if (desc) desc.innerText = "📍 Auto-detected location populated into Country, City, State, and Pincode.";

        if (window.sellerShowToast) {
          window.sellerShowToast("📍 Location detected: " + city + ", " + state + " (" + pin + ")", "pin_drop");
        }
      }
    };

    window.handleAddressCitySelect = function (cityName) {
      const reg = {
        "Jaipur": { state: "Rajasthan", defaultPincode: "302001", hub: "JAI Air Cargo Hub" },
        "Bengaluru": { state: "Karnataka", defaultPincode: "560038", hub: "BLR Kempegowda Air Hub" },
        "Mumbai": { state: "Maharashtra", defaultPincode: "400001", hub: "BOM Chhatrapati Shivaji Air Hub" },
        "New Delhi": { state: "Delhi", defaultPincode: "110001", hub: "DEL IGI Cargo City" }
      }[cityName] || { state: "Rajasthan", defaultPincode: "302001", hub: "Express Facility" };

      const cityHidden = document.getElementById("address-modal-city");
      const stateInput = document.getElementById("address-modal-state");
      const pinHidden = document.getElementById("address-modal-pincode");
      const pinSelect = document.getElementById("address-modal-pincode-select");
      const hubEl = document.getElementById("addr-hub-indicator");

      if (cityHidden) cityHidden.value = cityName;
      if (stateInput) stateInput.value = reg.state;
      if (pinHidden) pinHidden.value = reg.defaultPincode;
      if (hubEl) hubEl.innerText = reg.hub;

      if (pinSelect) {
        for (let i = 0; i < pinSelect.options.length; i++) {
          if (pinSelect.options[i].value === reg.defaultPincode) {
            pinSelect.selectedIndex = i;
            break;
          }
        }
      }
    };

    window.handleAddressPincodeSelect = function (pincode) {
      const pinHidden = document.getElementById("address-modal-pincode");
      if (pinHidden) pinHidden.value = pincode;
      if (typeof window.lookupPincode === 'function') {
        window.lookupPincode(pincode);
      }
    };

    window.handleAddressCountryChange = function (countryCode) {
      if (window.sellerShowToast) {
        window.sellerShowToast("Country updated to " + countryCode, "public");
      }
    };
`;

const lastScriptIdx = html.lastIndexOf('</script>');
if (lastScriptIdx !== -1) {
  html = html.substring(0, lastScriptIdx) + '\n' + storefrontGeoScript + '\n' + html.substring(lastScriptIdx);
  console.log('✓ Injected storefront geolocation controllers!');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Saved updated stitch-designs/storefront_home.html!');

