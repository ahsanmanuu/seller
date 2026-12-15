const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'stitch-designs', 'landing_page.html');
let html = fs.readFileSync(filePath, 'utf8');

console.log('Original file size:', html.length);

// 1. UPDATE SLIDE 2 PRODUCT CARD (Spectra ANC)
const oldSlide2Card = `<h3 class="font-display font-bold theme-heading text-lg">Spectra ANC Wireless Hi-Fi</h3>
                  <span class="currency-price text-xl font-bold text-cyan-600 dark:text-cyan-400 font-display" data-usd="299">$299.00</span>
                </div>
                <p class="text-xs theme-muted mt-1">Titanium 40mm transducers • 48-hr playback • Hard-shell travel case.</p>
                <div class="flex items-center justify-between mt-4 pt-3 border-t border-black/10 dark:border-white/10">
                  <span class="text-xs theme-muted font-mono">Stock Mirror: Active</span>
                  <button onclick="window.openMiniCart('Spectra ANC Wireless Hi-Fi', 299, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80')" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no" >shopping_bag</span>
                    <span>Add to Bag</span>
                  </button>`;

const newSlide2Card = `<h3 class="font-display font-bold theme-heading text-lg">Spectra ANC Wireless Hi-Fi</h3>
                  <div class="flex items-baseline gap-1.5">
                    <span class="text-xl font-bold text-cyan-600 dark:text-cyan-400 font-display">₹22,999</span>
                    <span class="text-xs line-through theme-muted font-mono">₹29,999</span>
                  </div>
                </div>
                <p class="text-xs theme-muted mt-1 text-justify-pro">Titanium 40mm transducers with active spatial acoustics • 48-hr playback • Lossless studio certification.</p>
                <div class="flex items-center justify-between mt-4 pt-3 border-t border-black/10 dark:border-white/10">
                  <span class="text-xs theme-muted font-mono">⚡ 1-Click Bharat Checkout</span>
                  <button onclick="window.openInstantCheckout('prod_lumina_01', 'store_lumina_03')" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no" >bolt</span>
                    <span>Instant Checkout ⚡</span>
                  </button>`;

if (html.includes(oldSlide2Card)) {
  html = html.replace(oldSlide2Card, newSlide2Card);
  console.log('✓ Slide 2 card updated to Instant Checkout & Indian Rupees');
} else {
  console.warn('⚠️ Slide 2 card target string not found directly, trying flexible regex');
  html = html.replace(
    /onclick=["']window\.openMiniCart\('Spectra ANC Wireless Hi-Fi'[^"']*["']/,
    `onclick="window.openInstantCheckout('prod_lumina_01', 'store_lumina_03')"`
  );
}

// 2. UPDATE SLIDE 3 PRODUCT CARD (Botanica Night Repair Elixir)
const oldSlide3Card = `<h3 class="font-display font-bold theme-heading text-lg">Botanica Night Repair Elixir</h3>
                  <span class="currency-price text-xl font-bold text-emerald-600 dark:text-emerald-400 font-display" data-usd="64">$64.00</span>
                </div>
                <p class="text-xs theme-muted mt-1">Cold-extracted botanical oils • Automated 30-day replenishment dispatch.</p>
                <div class="flex items-center justify-between mt-4 pt-3 border-t border-black/10 dark:border-white/10">
                  <span class="text-xs theme-muted font-mono">89% Retention Rate</span>
                  <button onclick="window.openMiniCart('Botanica Night Repair Elixir', 64, 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80')" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no" >shopping_bag</span>
                    <span>Add to Bag</span>
                  </button>`;

const newSlide3Card = `<h3 class="font-display font-bold theme-heading text-lg">Botanica Night Repair Elixir</h3>
                  <div class="flex items-baseline gap-1.5">
                    <span class="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-display">₹1,899</span>
                    <span class="text-xs line-through theme-muted font-mono">₹2,499</span>
                  </div>
                </div>
                <p class="text-xs theme-muted mt-1 text-justify-pro">Farm-to-face pure Kashmiri Mongra saffron with 26 authentic Ayurvedic botanicals • Artisan cold-pressed.</p>
                <div class="flex items-center justify-between mt-4 pt-3 border-t border-black/10 dark:border-white/10">
                  <span class="text-xs theme-muted font-mono">🌿 Handcrafted in Jaipur</span>
                  <button onclick="window.openInstantCheckout('prod_botanica_01', 'store_botanica_04')" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
                    <span class="material-symbols-outlined text-sm notranslate" translate="no" >bolt</span>
                    <span>Instant Checkout ⚡</span>
                  </button>`;

if (html.includes(oldSlide3Card)) {
  html = html.replace(oldSlide3Card, newSlide3Card);
  console.log('✓ Slide 3 card updated to Instant Checkout & Indian Rupees');
} else {
  console.warn('⚠️ Slide 3 card target string not found directly, trying flexible regex');
  html = html.replace(
    /onclick=["']window\.openMiniCart\('Botanica Night Repair Elixir'[^"']*["']/,
    `onclick="window.openInstantCheckout('prod_botanica_01', 'store_botanica_04')"`
  );
}

// 3. UPDATE SLIDE 4 / PREVIEW CARD (Royal Peacock Brass Diya)
html = html.replace(
  `<span class="currency-price text-xl font-bold text-amber-600 dark:text-amber-400 font-display" data-usd="120">$120.00</span>`,
  `<div class="flex items-baseline gap-1.5">
                    <span class="text-xl font-bold text-amber-600 dark:text-amber-400 font-display">₹2,499</span>
                    <span class="text-xs line-through theme-muted font-mono">₹3,999</span>
                  </div>`
);

// 4. REMOVE THE LEGACY CART DRAWER MARKUP COMPLETELY
const cartDrawerRegex = /<!-- =+\s*-->\s*<!-- 5\. MINI CART DRAWER \(DEMO\)[\s\S]*?<!-- =+\s*-->\s*<!-- 5B\. INSTANT SOVEREIGN CHECKOUT MODAL/i;

if (cartDrawerRegex.test(html)) {
  html = html.replace(cartDrawerRegex, `<!-- ========================================================================= -->
  <!-- 5. UNIFIED PRO INSTANT SOVEREIGN CHECKOUT MODAL (ALL PRODUCTS & STORES)  -->
  <!-- ========================================================================= -->`);
  console.log('✓ Legacy cart drawer markup removed cleanly!');
} else {
  console.warn('⚠️ Cart drawer block not matched by regex, checking specific id');
  const cartIdx = html.indexOf('id="cart-drawer"');
  if (cartIdx !== -1) {
    const endDivIdx = html.indexOf('<!-- 5B. INSTANT SOVEREIGN CHECKOUT MODAL', cartIdx);
    if (endDivIdx !== -1) {
      const beforeCart = html.lastIndexOf('<!--', cartIdx);
      html = html.substring(0, beforeCart) + '<!-- UNIFIED CHECKOUT MODAL -->\n' + html.substring(endDivIdx);
      console.log('✓ Removed cart-drawer via index bounds');
    }
  }
}

// 5. UPDATE INSTANT CHECKOUT MODAL HEADER & DYNAMIC LABELS
// Ensure elements have clear IDs: chk-store-rank-badge, chk-store-sla, chk-store-gstin, chk-product-badge, chk-upi-id-display
html = html.replace(
  `id="chk-store-name">ArtisanCrafts by Priya</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase">
                #1 Ranked Store
              </span>`,
  `id="chk-store-name">ArtisanCrafts by Priya</span>
              <span id="chk-store-rank-badge" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wide">
                🏆 #1 Ranked Store
              </span>`
);

html = html.replace(
  `<span>99.4% On-Time SLA</span>
              <span>•</span>
              <span class="text-emerald-500 font-mono">GSTIN: 08AABCU9603R1ZM</span>`,
  `<span id="chk-store-sla">99.4% On-Time SLA</span>
              <span>•</span>
              <span id="chk-store-gstin" class="text-emerald-500 font-mono">GSTIN: 08AABCU9603R1ZM</span>`
);

html = html.replace(
  `<div class="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
                <span>🔥 #1 Best Seller</span>
                <span>•</span>
                <span>Moradabad GI Tag</span>
              </div>`,
  `<div id="chk-product-badge" class="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <span>🔥 #1 Best Seller</span>
                <span>•</span>
                <span>Moradabad GI Tag</span>
              </div>`
);

html = html.replace(
  `<span class="font-mono font-bold text-indigo-500">artisancrafts@upi</span>`,
  `<span class="font-mono font-bold text-indigo-500" id="chk-upi-id-display">artisancrafts@upi</span>`
);

fs.writeFileSync(filePath, html, 'utf8');
console.log('Saved patched landing_page.html, new size:', html.length);

