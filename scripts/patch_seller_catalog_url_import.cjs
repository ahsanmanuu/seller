const fs = require('fs');
const path = require('path');

const targetHtml = path.join(__dirname, '../stitch-designs/seller_catalog.html');
let html = fs.readFileSync(targetHtml, 'utf8');

// 1. New URL Import Modal Markup
const oldModalRegex = /<!-- 1-CLICK URL SCRAPER IMPORT MODAL -->[\s\S]*?<!-- BULK CSV \/ EXCEL UPLOAD MODAL -->/;

const newModalHtml = `<!-- 1-CLICK URL SCRAPER IMPORT & SPECIFICATION MAPPER MODAL -->
  <div id="url-import-modal" class="hidden fixed inset-0 bg-black/70 backdrop-blur-sm z-[90] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
    <div class="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden transition-all">
      <!-- Modal Header -->
      <div class="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02] shrink-0">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-400">
            <span class="material-symbols-outlined text-lg notranslate" translate="no">link</span>
          </div>
          <div>
            <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
              <span>1-Click Smart E-Commerce URL Import</span>
              <span class="px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 text-[10px] font-mono font-medium border border-purple-500/20">AI Attribute Engine</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Paste any product link from Amazon, Shopify, Flipkart, Etsy, Myntra, or Meesho to extract photos, specs, descriptions, and pricing.
            </p>
          </div>
        </div>
        <button onclick="window.closeUrlImportModal()" class="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Scrollable Modal Body -->
      <div class="p-5 space-y-4 overflow-y-auto max-h-[calc(92vh-130px)]">
        <!-- URL Input & Scrape Control Bar -->
        <div class="space-y-2">
          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono">Product URL (Paste Here):</label>
          <div class="flex flex-col sm:flex-row gap-2">
            <div class="relative flex-1">
              <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm notranslate" translate="no">http</span>
              <input type="text" id="import-url-input" placeholder="https://www.amazon.in/dp/... or https://store.myshopify.com/products/..." class="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/30"/>
            </div>
            <button id="btn-trigger-scrape" onclick="window.triggerUrlScrape()" class="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md hover:shadow-purple-500/25 cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">smart_toy</span>
              <span id="btn-trigger-scrape-label">Parse &amp; Extract Data</span>
            </button>
          </div>

          <!-- Quick Samples & Storage Toggle -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
            <div class="flex flex-wrap items-center gap-1.5 text-slate-400 font-mono">
              <span>Try Sample:</span>
              <button type="button" onclick="document.getElementById('import-url-input').value='https://www.etsy.com/listing/brass-urli-bowl'; window.triggerUrlScrape();" class="hover:text-purple-400 underline">Etsy Brass Urli</button>
              <span>•</span>
              <button type="button" onclick="document.getElementById('import-url-input').value='https://www.myntra.com/saree/tussar-silk'; window.triggerUrlScrape();" class="hover:text-purple-400 underline">Myntra Silk Saree</button>
              <span>•</span>
              <button type="button" onclick="document.getElementById('import-url-input').value='https://www.amazon.in/dp/B08XYZ1234'; window.triggerUrlScrape();" class="hover:text-purple-400 underline">Amazon Peacock Diya</button>
            </div>
            <label class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input type="checkbox" id="scrape-mirror-storage-chk" checked class="rounded border-slate-300 text-purple-600 focus:ring-purple-500"/>
              <span class="text-[11px] font-medium flex items-center gap-1">
                <span class="material-symbols-outlined text-xs text-emerald-500 notranslate" translate="no">cloud_upload</span>
                Auto-sync images to Supabase Storage CDN
              </span>
            </label>
          </div>
        </div>

        <!-- EXTRACTED WORKBENCH & SPECIFICATION MAPPING AREA (Hidden initially) -->
        <div id="url-scrape-preview" class="hidden space-y-4 pt-3 border-t border-slate-200 dark:border-white/10">
          <!-- Status Banner -->
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-900 dark:text-purple-200 text-xs">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-sm text-purple-500 notranslate" translate="no">check_circle</span>
              <span id="scrape-source-badge" class="font-bold">Extracted from E-Commerce Store</span>
            </div>
            <div class="flex items-center gap-2 text-[11px] font-mono">
              <span id="scrape-photos-count" class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-700 dark:text-purple-300">0 Photos</span>
              <span id="scrape-specs-count" class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-700 dark:text-purple-300">0 Specs</span>
            </div>
          </div>

          <!-- 1. Extracted Product Photos Gallery Strip -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm text-purple-500 notranslate" translate="no">photo_library</span>
                <span>Product Photo Gallery (Select &amp; Reorder):</span>
              </label>
              <span class="text-[10px] text-slate-400">First photo is default Cover Image</span>
            </div>
            <div id="scrape-photos-gallery" class="flex items-center gap-3 overflow-x-auto pb-2 pt-1 min-h-[90px]">
              <!-- Dynamically populated photo cards -->
            </div>
          </div>

          <!-- 2. Product Details Two-Column Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Left Column: Title, Category, SKU, Pricing -->
            <div class="space-y-3">
              <div>
                <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Product Title:</label>
                <input type="text" id="scrape-edit-title" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-medium focus:border-purple-500"/>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Store Category:</label>
                  <select id="scrape-edit-category" class="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs">
                    <!-- Populated dynamically -->
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Catalog SKU:</label>
                  <input type="text" id="scrape-edit-sku" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-mono"/>
                </div>
              </div>

              <!-- Pricing Matrix Card -->
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-2">
                <div class="text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono flex items-center justify-between">
                  <span>Pricing &amp; Margins (INR)</span>
                  <span id="scrape-edit-margin-badge" class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-bold">54.2% Margin</span>
                </div>
                <div class="grid grid-cols-3 gap-2">
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">Selling Price (₹)</label>
                    <input type="number" id="scrape-edit-price" oninput="window.recalcScrapeMargin()" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-xs font-bold text-purple-600 dark:text-purple-400"/>
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">MRP / Strike (₹)</label>
                    <input type="number" id="scrape-edit-mrp" oninput="window.recalcScrapeMargin()" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-xs font-bold text-slate-500 line-through"/>
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">Estimated Cost (₹)</label>
                    <input type="number" id="scrape-edit-cost" oninput="window.recalcScrapeMargin()" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-xs text-slate-600 dark:text-slate-400"/>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-white/5">
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">HSN &amp; GST %</label>
                    <input type="text" id="scrape-edit-hsn" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-xs font-mono"/>
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">Initial Stock</label>
                    <input type="number" id="scrape-edit-stock" value="20" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-xs"/>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right Column: Description & Specifications -->
            <div class="space-y-3">
              <div>
                <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">Product Description:</label>
                <textarea id="scrape-edit-description" rows="4" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs leading-relaxed focus:border-purple-500"></textarea>
              </div>

              <!-- Specifications & Technical Attributes List -->
              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-purple-500 notranslate" translate="no">tune</span>
                    <span>Mapped Specifications &amp; Attributes:</span>
                  </label>
                  <button type="button" onclick="window.addScrapeSpecRow()" class="text-[10px] font-bold text-purple-500 hover:text-purple-400 flex items-center gap-0.5 cursor-pointer">
                    <span class="material-symbols-outlined text-xs notranslate" translate="no">add</span> Add Row
                  </button>
                </div>
                <div id="scrape-edit-specs-list" class="max-h-44 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10">
                  <!-- Dynamically rendered spec rows -->
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Modal Footer Action Bar -->
      <div class="px-5 py-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02] shrink-0">
        <button type="button" onclick="window.closeUrlImportModal()" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer">
          Cancel / Discard
        </button>
        <button id="btn-save-scraped" onclick="window.saveScrapedProductToCatalog()" class="hidden px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 hover:scale-[1.02] transition-all cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">cloud_done</span>
          <span>1-Click Save &amp; Publish to Catalog</span>
        </button>
      </div>
    </div>
  </div>

  <!-- BULK CSV / EXCEL UPLOAD MODAL -->`;

html = html.replace(oldModalRegex, newModalHtml);

// 2. JavaScript Handlers Replacement
// Replace both triggerUrlScrape blocks and wire up the complete interactive mapping workbench
const oldJsRegex = /\/\/ 1-Click URL Scraper with Live In-Modal Editable Review Screen[\s\S]*?\/\/ Bulk Upload Modal Handlers/;

const newJsCode = `// 1-Click URL Scraper with Live In-Modal Editable Review Screen
      window.CATEGORIES_LIST = [
        "Brass Sculptures & Diyas",
        "Handloom Textiles & Sarees",
        "Heritage Paintings & Art",
        "Ceramics & Pottery",
        "Woodcraft & Carvings",
        "Eco-friendly Festive Decor",
        "Terracotta & Clay Artifacts",
        "Marble & Stone Inlay Art",
        "Dhokra & Metal Bell Craft",
        "Zari & Embroidery Apparel",
        "Handmade Jewelry & Silver",
        "Ayurvedic & Herbal Wellness",
        "Organic Spice & Pantry",
        "Leather Craft & Juttis",
        "Bespoke Home Furnishings",
        "Heritage Crafts & Decor"
      ];

      window.openUrlImportModal = function() {
        const modal = document.getElementById('url-import-modal');
        if (modal) modal.classList.remove('hidden');
      };

      window.closeUrlImportModal = function() {
        const modal = document.getElementById('url-import-modal');
        if (modal) modal.classList.add('hidden');
      };

      // Recalculates gross margin % in real-time
      window.recalcScrapeMargin = function() {
        const price = Number(document.getElementById('scrape-edit-price')?.value) || 0;
        let cost = Number(document.getElementById('scrape-edit-cost')?.value);
        if (!cost && price > 0) {
          cost = Math.round(price * 0.42);
          if (document.getElementById('scrape-edit-cost')) document.getElementById('scrape-edit-cost').value = cost;
        }
        const marginBadge = document.getElementById('scrape-edit-margin-badge');
        if (price > 0 && cost >= 0) {
          const margin = Math.round(((price - cost) / price) * 1000) / 10;
          if (marginBadge) marginBadge.textContent = margin + '% Margin';
        }
      };

      // Appends a new Key-Value row in the specifications list
      window.addScrapeSpecRow = function(key = '', val = '') {
        const container = document.getElementById('scrape-edit-specs-list');
        if (!container) return;
        const row = document.createElement('div');
        row.className = 'scrape-spec-row flex items-center gap-2 py-1 border-b border-slate-200 dark:border-white/5';
        row.innerHTML = \`
          <input type="text" value="\${(key || '').replace(/"/g, '&quot;')}" placeholder="Specification (e.g. Dimensions)" class="spec-key w-1/3 px-2 py-1 rounded bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-200"/>
          <input type="text" value="\${(val || '').replace(/"/g, '&quot;')}" placeholder="Value (e.g. 24 x 18 cm)" class="spec-val flex-1 px-2 py-1 rounded bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs text-purple-600 dark:text-purple-300"/>
          <button type="button" onclick="this.closest('.scrape-spec-row').remove()" class="text-slate-400 hover:text-rose-500 p-1" title="Remove specification">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
          </button>
        \`;
        container.appendChild(row);
      };

      // Trigger URL Extraction & Attribute Mapping
      window.triggerUrlScrape = async function() {
        const urlInput = document.getElementById('import-url-input');
        const url = urlInput ? urlInput.value.trim() : '';
        if (!url) {
          window.showCatalogToast('Please enter an e-commerce product URL', 'error');
          return;
        }

        const btn = document.getElementById('btn-trigger-scrape');
        const label = document.getElementById('btn-trigger-scrape-label');
        if (btn) btn.disabled = true;
        if (label) label.textContent = 'Extracting Specs & Photos...';

        const autoMirror = document.getElementById('scrape-mirror-storage-chk')?.checked !== false;

        try {
          const res = await fetch('/api/seller/catalog/import-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url,
              storeId: window.catalogState?.storeId || 'store_artisan_01',
              autoMirrorImages: autoMirror
            })
          });

          const data = await res.json();
          if (!data || !data.success || !data.product) {
            throw new Error(data.error || 'Failed to extract specifications');
          }

          const prod = data.product;
          window.catalogState.stagedScrapedProduct = prod;

          // 1. Populate Photos Gallery Strip
          const gallery = document.getElementById('scrape-photos-gallery');
          if (gallery) {
            gallery.innerHTML = '';
            const images = (prod.images && prod.images.length > 0) ? prod.images : [];
            images.forEach((imgUrl, idx) => {
              const card = document.createElement('div');
              card.className = 'scrape-photo-card relative w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer group transition-all ' + (idx === 0 ? 'border-purple-500 ring-2 ring-purple-500/30' : 'border-slate-200 dark:border-white/15 opacity-80 hover:opacity-100');
              card.setAttribute('data-img-url', imgUrl);
              card.onclick = function() {
                // Set as cover image
                document.querySelectorAll('.scrape-photo-card').forEach(c => {
                  c.classList.remove('border-purple-500', 'ring-2', 'ring-purple-500/30');
                  c.classList.add('border-slate-200', 'dark:border-white/15', 'opacity-80');
                  const pill = c.querySelector('.cover-pill');
                  if (pill) pill.remove();
                });
                card.classList.add('border-purple-500', 'ring-2', 'ring-purple-500/30');
                card.classList.remove('opacity-80');
                const p = document.createElement('span');
                p.className = 'cover-pill absolute top-1 left-1 px-1 py-0.5 rounded bg-purple-600 text-[8px] font-bold text-white shadow';
                p.textContent = '★ Cover';
                card.appendChild(p);
                window.catalogState.stagedCoverImage = imgUrl;
              };

              card.innerHTML = \`
                <img src="\${imgUrl}" class="w-full h-full object-cover"/>
                \${idx === 0 ? '<span class="cover-pill absolute top-1 left-1 px-1 py-0.5 rounded bg-purple-600 text-[8px] font-bold text-white shadow">★ Cover</span>' : ''}
                <span class="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/60 text-[8px] font-mono text-emerald-400">CDN ✓</span>
              \`;
              gallery.appendChild(card);
            });
            window.catalogState.stagedCoverImage = images[0] || '';
          }

          // 2. Populate Title, Category, SKU
          document.getElementById('scrape-edit-title').value = prod.title || '';
          
          const catSelect = document.getElementById('scrape-edit-category');
          if (catSelect) {
            catSelect.innerHTML = window.CATEGORIES_LIST.map(cat => 
              \`<option value="\${cat}" \${(prod.category === cat) ? 'selected' : ''}>\${cat}</option>\`
            ).join('');
          }

          document.getElementById('scrape-edit-sku').value = prod.sku || ('IMP-' + Math.floor(1000 + Math.random() * 9000));

          // 3. Populate Pricing
          document.getElementById('scrape-edit-price').value = prod.basePrice || 2499;
          document.getElementById('scrape-edit-mrp').value = prod.baseMrp || Math.round((prod.basePrice || 2499) * 1.4);
          document.getElementById('scrape-edit-cost').value = prod.costPrice || Math.round((prod.basePrice || 2499) * 0.42);
          document.getElementById('scrape-edit-hsn').value = (prod.hsnCode || '74199990') + ' (' + (prod.gstRate || 12) + '% GST)';
          document.getElementById('scrape-edit-stock').value = prod.stockQuantity || 20;
          window.recalcScrapeMargin();

          // 4. Populate Description
          document.getElementById('scrape-edit-description').value = prod.description || '';

          // 5. Populate Specifications List
          const specsContainer = document.getElementById('scrape-edit-specs-list');
          if (specsContainer) {
            specsContainer.innerHTML = '';
            const specs = prod.specifications || {};
            Object.entries(specs).forEach(([k, v]) => {
              window.addScrapeSpecRow(k, v);
            });
            if (Object.keys(specs).length === 0) {
              window.addScrapeSpecRow('Material', 'Master Grade Artisan Spec');
              window.addScrapeSpecRow('Dimensions', '24 x 18 x 15 cm');
              window.addScrapeSpecRow('Country of Origin', 'India');
            }
          }

          // Update Counts and Badges
          document.getElementById('scrape-source-badge').textContent = 'Extracted from ' + (data.sourceDomain || prod.sourceDomain || 'E-Commerce Store');
          document.getElementById('scrape-photos-count').textContent = (prod.images?.length || 0) + ' Photos Mapped';
          document.getElementById('scrape-specs-count').textContent = Object.keys(prod.specifications || {}).length + ' Specs Mapped';

          // Reveal Workbench & Save Button
          document.getElementById('url-scrape-preview').classList.remove('hidden');
          document.getElementById('btn-save-scraped').classList.remove('hidden');

          window.showCatalogToast('Product extracted! Edit photos, specs, or pricing before saving.', 'success');
        } catch(err) {
          console.error('[triggerUrlScrape Error]:', err);
          window.showCatalogToast('Scraper error: ' + err.message, 'error');
        } finally {
          if (btn) btn.disabled = false;
          if (label) label.textContent = 'Parse & Extract Data';
        }
      };

      // Save Scraped Product to Catalog & Databases
      window.saveScrapedProductToCatalog = async function() {
        const staged = window.catalogState.stagedScrapedProduct || {};
        
        // Collect updated specifications
        const updatedSpecs = {};
        document.querySelectorAll('.scrape-spec-row').forEach(row => {
          const k = row.querySelector('.spec-key')?.value.trim();
          const v = row.querySelector('.spec-val')?.value.trim();
          if (k && v) {
            updatedSpecs[k] = v;
          }
        });

        // Collect photo gallery with cover photo first
        const photoCards = Array.from(document.querySelectorAll('.scrape-photo-card'));
        let selectedImages = photoCards.map(c => c.getAttribute('data-img-url')).filter(Boolean);
        const coverImg = window.catalogState.stagedCoverImage;
        if (coverImg && selectedImages.includes(coverImg)) {
          selectedImages = [coverImg, ...selectedImages.filter(u => u !== coverImg)];
        }
        if (selectedImages.length === 0 && staged.images) {
          selectedImages = staged.images;
        }

        const hsnRaw = document.getElementById('scrape-edit-hsn')?.value || '74199990';
        const hsnCode = hsnRaw.split(' ')[0];
        const gstMatch = /\((\d+)%\s*GST\)/i.exec(hsnRaw);
        const gstRate = gstMatch ? Number(gstMatch[1]) : (staged.gstRate || 12);

        const basePrice = Number(document.getElementById('scrape-edit-price')?.value) || staged.basePrice || 2499;
        const baseMrp = Number(document.getElementById('scrape-edit-mrp')?.value) || staged.baseMrp || Math.round(basePrice * 1.4);
        const costPrice = Number(document.getElementById('scrape-edit-cost')?.value) || Math.round(basePrice * 0.42);
        const marginPercent = Math.round(((basePrice - costPrice) / basePrice) * 1000) / 10;

        const finalPayload = {
          ...staged,
          storeId: window.catalogState?.storeId || staged.storeId || 'store_artisan_01',
          title: document.getElementById('scrape-edit-title')?.value.trim() || staged.title,
          category: document.getElementById('scrape-edit-category')?.value || staged.category || 'Heritage Crafts & Decor',
          sku: document.getElementById('scrape-edit-sku')?.value.trim() || staged.sku,
          basePrice,
          baseMrp,
          costPrice,
          marginPercent,
          stockQuantity: Number(document.getElementById('scrape-edit-stock')?.value) || staged.stockQuantity || 20,
          description: document.getElementById('scrape-edit-description')?.value.trim() || staged.description,
          hsnCode,
          gstRate,
          images: selectedImages,
          specifications: updatedSpecs,
          importedFrom: 'URL_IMPORT',
          sourceUrl: staged.sourceUrl || document.getElementById('import-url-input')?.value.trim(),
          sourceDomain: staged.sourceDomain
        };

        const saveBtn = document.getElementById('btn-save-scraped');
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Saving to Supabase & Catalog...';
        }

        try {
          const res = await fetch('/api/seller/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalPayload)
          });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product "' + finalPayload.title + '" saved & published with ' + selectedImages.length + ' photos & ' + Object.keys(updatedSpecs).length + ' specs!', 'success');
            window.closeUrlImportModal();
            window.fetchCatalogSilently(true);
          } else {
            throw new Error(data.error || 'Failed to save product');
          }
        } catch(err) {
          console.error('[saveScrapedProduct Error]:', err);
          window.showCatalogToast('Save error: ' + err.message, 'error');
        } finally {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">cloud_done</span><span>1-Click Save &amp; Publish to Catalog</span>';
          }
        }
      };
      window.saveScrapedProduct = window.saveScrapedProductToCatalog;

      // Bulk Upload Modal Handlers`;

html = html.replace(oldJsRegex, newJsCode);

// Write updated HTML to stitch-designs/seller_catalog.html
fs.writeFileSync(targetHtml, html, 'utf8');
console.log('Successfully patched stitch-designs/seller_catalog.html!');

// Also write to public/static/seller_catalog.html
const publicHtml = path.join(__dirname, '../public/static/seller_catalog.html');
fs.writeFileSync(publicHtml, html, 'utf8');
console.log('Successfully synced public/static/seller_catalog.html!');

