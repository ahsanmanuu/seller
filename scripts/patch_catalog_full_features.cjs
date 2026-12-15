const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'build_seller_catalog.cjs');
let code = fs.readFileSync(targetFile, 'utf8');

// 1. Fix Header placement: Move masterHeader inside div.ml-64 container
const oldBodyStart = `<body class="bg-slate-50 dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans antialiased transition-colors duration-200">

  <!-- MASTER HEADER -->
  \${masterHeader}

  <!-- SIDEBAR NAVIGATION -->
  \${sidebarHtml}

  <!-- MAIN COCKPIT WORKSPACE -->
  <main class="xl:pl-72 pl-64 pt-20 pb-24 min-h-screen">
    <div class="px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] mx-auto space-y-6">`;

const newBodyStart = `<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 transition-colors duration-200">

  <!-- SIDEBAR NAVIGATION (Fixed Left z-40) -->
  \${sidebarHtml}

  <!-- MAIN CONTENT CONTAINER (Offset by Sidebar Width ml-64 xl:ml-72) -->
  <div class="ml-64 xl:ml-72 flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">

    <!-- MASTER HEADER CAPSULE (Starts at x=256px, NEVER behind sidebar) -->
    \${masterHeader}

    <main class="flex-1 p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto w-full">
      <div class="space-y-4">`;

if (code.includes(oldBodyStart)) {
  code = code.replace(oldBodyStart, newBodyStart);
}

// Fix main closing tag
const oldMainClose = `    </div>
  </main>`;
const newMainClose = `      </div>
    </main>
  </div>`;
if (code.includes(oldMainClose)) {
  code = code.replace(oldMainClose, newMainClose);
}

// 2. Expand category dropdown options to 16+ comprehensive Indian D2C categories
const categoryOptionsHtml = `
              <option value="ALL">All Categories (Fleet)</option>
              <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
              <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
              <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
              <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
              <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
              <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              <option value="Terracotta & Clay Artifacts">Terracotta &amp; Clay Artifacts</option>
              <option value="Marble & Stone Inlay Art">Marble &amp; Stone Inlay Art</option>
              <option value="Dhokra & Metal Bell Craft">Dhokra &amp; Metal Bell Craft</option>
              <option value="Zari & Embroidery Apparel">Zari &amp; Embroidery Apparel</option>
              <option value="Ayurvedic & Herbal Wellness">Ayurvedic &amp; Herbal Wellness</option>
              <option value="Organic Spices & Gourmet Food">Organic Spices &amp; Gourmet Food</option>
              <option value="Handcrafted Leather & Footwear">Handcrafted Leather &amp; Footwear</option>
              <option value="Temple Jewelry & Silver Filigree">Temple Jewelry &amp; Silver Filigree</option>
              <option value="Home Fragrances & Dhoop Samagri">Home Fragrances &amp; Dhoop Samagri</option>
              <option value="Handmade Paper & Stationery">Handmade Paper &amp; Stationery</option>
`;

code = code.replace(
  /<select id="filter-category"[\s\S]*?<\/select>/,
  `<select id="filter-category" onchange="window.handleCategoryFilter(this.value)" class="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold !outline-none focus:!outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs">${categoryOptionsHtml}</select>`
);

// 3. Replace Add Product Modal with comprehensive 16+ categories, dynamic specs builder, multiple image upload, video preview, offline sync
const enhancedAddProductModal = `
  <!-- ADD SINGLE PRODUCT MODAL (Enhanced with 16+ Categories, Dynamic Specs Builder, Multi-Image, Video, Offline Sync) -->
  <div id="add-product-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-2xl max-h-[92vh] overflow-y-auto custom-scroll rounded-3xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">add_circle</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Add Product to Artisan Fleet</h3>
            <div class="text-[10px] text-slate-500">Supports Online Publish, Offline Local Sync, Lossless WebP Compression</div>
          </div>
        </div>
        <button onclick="window.closeAddProductModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <form id="add-product-form" onsubmit="window.submitAddProductForm(event)" class="space-y-4 text-xs">
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Title *</label>
          <input type="text" id="add-title" required placeholder="e.g. Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-emerald-500"/>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category (16 D2C Categories) *</label>
            <select id="add-category" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-emerald-500">
              <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
              <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
              <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
              <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
              <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
              <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              <option value="Terracotta & Clay Artifacts">Terracotta &amp; Clay Artifacts</option>
              <option value="Marble & Stone Inlay Art">Marble &amp; Stone Inlay Art</option>
              <option value="Dhokra & Metal Bell Craft">Dhokra &amp; Metal Bell Craft</option>
              <option value="Zari & Embroidery Apparel">Zari &amp; Embroidery Apparel</option>
              <option value="Ayurvedic & Herbal Wellness">Ayurvedic &amp; Herbal Wellness</option>
              <option value="Organic Spices & Gourmet Food">Organic Spices &amp; Gourmet Food</option>
              <option value="Handcrafted Leather & Footwear">Handcrafted Leather &amp; Footwear</option>
              <option value="Temple Jewelry & Silver Filigree">Temple Jewelry &amp; Silver Filigree</option>
              <option value="Home Fragrances & Dhoop Samagri">Home Fragrances &amp; Dhoop Samagri</option>
              <option value="Handmade Paper & Stationery">Handmade Paper &amp; Stationery</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">SKU / Item Code</label>
            <input type="text" id="add-sku" placeholder="Auto-generated if blank (e.g. ART-DIYA-12IN)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"/>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Selling Price (₹) *</label>
            <input type="number" id="add-price" required value="2499" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">MRP Price (₹)</label>
            <input type="number" id="add-mrp" value="3999" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cost Price (COGS)</label>
            <input type="number" id="add-cost" value="1100" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Initial Stock</label>
            <input type="number" id="add-stock" value="25" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Low Stock Alert</label>
            <input type="number" id="add-low-stock" value="5" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">HSN / GST Slab</label>
            <input type="text" id="add-hsn" value="74199990 (18% GST)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono"/>
          </div>
        </div>

        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Rich Product Description</label>
          <textarea id="add-description" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-sans" placeholder="Detailed artisan heritage description, crafting technique, cultural significance, and care instructions..."></textarea>
        </div>

        <!-- Dynamic Specifications Builder -->
        <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wider font-mono">Product Specifications (Key-Value Builder)</span>
            <button type="button" onclick="window.addSpecRow()" class="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 font-bold text-[10px] flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">add</span>
              <span>+ Add Row</span>
            </button>
          </div>
          <div id="add-specs-container" class="space-y-2">
            <div class="grid grid-cols-2 gap-2 spec-row">
              <input type="text" placeholder="Key (e.g. Material)" value="Material" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
              <input type="text" placeholder="Value (e.g. Solid Virgin Brass)" value="Solid Virgin Brass (85% Copper, 15% Zinc)" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
            </div>
            <div class="grid grid-cols-2 gap-2 spec-row">
              <input type="text" placeholder="Key" value="Origin" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
              <input type="text" placeholder="Value" value="Moradabad, Uttar Pradesh" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>
            </div>
          </div>
        </div>

        <!-- Multiple Images & Video Section -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Images (Local File / URL)</label>
            <input type="file" id="add-file-images" multiple accept="image/*" onchange="window.handleAddImagesFile(event)" class="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-emerald-500/10 file:text-emerald-500 hover:file:bg-emerald-500/20 cursor-pointer"/>
            <input type="text" id="add-image-url" placeholder="Or paste Image URL..." value="https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80" class="w-full mt-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-[11px]"/>
            <div id="add-images-preview-strip" class="flex items-center gap-1.5 mt-2 overflow-x-auto">
              <div class="w-12 h-12 rounded-lg border-2 border-emerald-500 overflow-hidden relative shrink-0">
                <img src="https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80" class="w-full h-full object-cover"/>
                <span class="absolute bottom-0 right-0 bg-emerald-600 text-[8px] text-white px-1 font-bold">Cover</span>
              </div>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Video (Local File / MP4 URL)</label>
            <input type="file" id="add-file-video" accept="video/*" onchange="window.handleAddVideoFile(event)" class="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-purple-500/10 file:text-purple-500 hover:file:bg-purple-500/20 cursor-pointer"/>
            <input type="text" id="add-video-url" placeholder="Or video URL (.mp4)..." value="https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4" class="w-full mt-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-[11px]"/>
            <div class="mt-2 text-[10px] text-slate-400 flex items-center gap-1">
              <span class="material-symbols-outlined text-xs text-purple-400 notranslate" translate="no">videocam</span>
              <span>HD Video Showcase enabled on Storefront PDP</span>
            </div>
          </div>
        </div>

        <!-- Offline Storage Checkbox -->
        <div class="p-3 rounded-xl bg-slate-100 dark:bg-white/[0.03] border border-slate-300 dark:border-white/10 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <input type="checkbox" id="add-offline-checkbox" class="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500"/>
            <label for="add-offline-checkbox" class="font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
              Offline Product Sync &amp; Local Storage Engine
            </label>
          </div>
          <span class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">/uploads/products/*</span>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <button type="button" onclick="window.closeAddProductModal()" class="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
          <button type="submit" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
            <span>Publish to Storefront Catalog</span>
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- EDIT PRODUCT MODAL (Live In-Place Edit & Persistence) -->
  <div id="edit-product-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-xl max-h-[92vh] overflow-y-auto custom-scroll rounded-3xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">edit</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">Edit Product Details</h3>
            <div id="edit-modal-subtitle" class="text-[10px] text-slate-500">SKU: ART-DIYA-12IN</div>
          </div>
        </div>
        <button onclick="window.closeEditProductModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <form id="edit-product-form" onsubmit="window.submitEditProductForm(event)" class="space-y-4 text-xs">
        <input type="hidden" id="edit-product-id"/>
        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Product Title *</label>
          <input type="text" id="edit-title" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold"/>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
            <select id="edit-category" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold">
              <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
              <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
              <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
              <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
              <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
              <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              <option value="Terracotta & Clay Artifacts">Terracotta &amp; Clay Artifacts</option>
              <option value="Marble & Stone Inlay Art">Marble &amp; Stone Inlay Art</option>
              <option value="Dhokra & Metal Bell Craft">Dhokra &amp; Metal Bell Craft</option>
              <option value="Zari & Embroidery Apparel">Zari &amp; Embroidery Apparel</option>
              <option value="Ayurvedic & Herbal Wellness">Ayurvedic &amp; Herbal Wellness</option>
              <option value="Organic Spices & Gourmet Food">Organic Spices &amp; Gourmet Food</option>
              <option value="Handcrafted Leather & Footwear">Handcrafted Leather &amp; Footwear</option>
              <option value="Temple Jewelry & Silver Filigree">Temple Jewelry &amp; Silver Filigree</option>
              <option value="Home Fragrances & Dhoop Samagri">Home Fragrances &amp; Dhoop Samagri</option>
              <option value="Handmade Paper & Stationery">Handmade Paper &amp; Stationery</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
            <select id="edit-status" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold">
              <option value="ACTIVE">ACTIVE (Storefront Visible)</option>
              <option value="BLOCKED">BLOCKED (Hold / Suppressed)</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Price (₹)</label>
            <input type="number" id="edit-price" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">MRP (₹)</label>
            <input type="number" id="edit-mrp" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Stock</label>
            <input type="number" id="edit-stock" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono font-bold"/>
          </div>
        </div>

        <div>
          <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
          <textarea id="edit-description" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs"></textarea>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <button type="button" onclick="window.closeEditProductModal()" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
          <button type="submit" class="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
            <span>Save &amp; Update Product</span>
          </button>
        </div>
      </form>
    </div>
  </div>
`;

// Replace add-product-modal
const oldAddModalStart = code.indexOf('<!-- ADD SINGLE PRODUCT MODAL -->');
if (oldAddModalStart !== -1) {
  const oldAddModalEnd = code.indexOf('<!-- MASTER MODALS -->', oldAddModalStart);
  if (oldAddModalEnd !== -1) {
    code = code.slice(0, oldAddModalStart) + enhancedAddProductModal + '\n\n  ' + code.slice(oldAddModalEnd);
  }
}

// 4. Replace 1-Click URL Scraper Modal with IN-MODAL LIVE EDITABLE REVIEW SCREEN
const editableUrlScraperModalHtml = `
  <!-- 1-CLICK URL SCRAPER IMPORT MODAL (With Live In-Modal Editable Review Screen) -->
  <div id="url-import-modal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-2xl max-h-[92vh] overflow-y-auto custom-scroll rounded-3xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-500">
            <span class="material-symbols-outlined text-base notranslate" translate="no">link</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white font-display">1-Click Smart E-Commerce URL Scraper</h3>
            <div class="text-[10px] text-slate-500">Paste any product URL from Amazon, Shopify, Flipkart, Etsy, or Myntra</div>
          </div>
        </div>
        <button onclick="window.closeUrlImportModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">close</span>
        </button>
      </div>

      <!-- Scraper Input Area -->
      <div class="space-y-2">
        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300">Product URL to Scrape:</label>
        <div class="flex gap-2">
          <input type="text" id="import-url-input" placeholder="https://www.etsy.com/listing/brass-urli-bowl or https://myshopify.com/product/..." class="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-purple-500"/>
          <button type="button" id="btn-trigger-scrape" onclick="window.triggerUrlScrape()" class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-purple-600/20 cursor-pointer">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span>
            <span>Extract AI Specs</span>
          </button>
        </div>
        <div class="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
          <span>Try Samples:</span>
          <button type="button" onclick="document.getElementById('import-url-input').value='https://www.etsy.com/listing/brass-urli-bowl'; window.triggerUrlScrape()" class="hover:text-purple-400 underline cursor-pointer">Etsy Brass Urli</button>
          <span>•</span>
          <button type="button" onclick="document.getElementById('import-url-input').value='https://www.myntra.com/saree/tussar-silk'; window.triggerUrlScrape()" class="hover:text-purple-400 underline cursor-pointer">Myntra Tussar Silk Saree</button>
          <span>•</span>
          <button type="button" onclick="document.getElementById('import-url-input').value='https://amazon.in/dp/B08X-sheesham-spice-box'; window.triggerUrlScrape()" class="hover:text-purple-400 underline cursor-pointer">Amazon Sheesham Spice Box</button>
        </div>
      </div>

      <!-- LIVE EDITABLE REVIEW SCREEN (Appears after extraction) -->
      <div id="url-scrape-preview" class="hidden p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/15 border border-purple-500/30 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-purple-200 dark:border-purple-500/20">
          <span class="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">check_circle</span>
            Extracted Product — Edit Any Field Before Publishing
          </span>
          <span id="scrape-source-badge" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300">Extracted from Etsy</span>
        </div>

        <div class="space-y-3 text-xs">
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Editable Product Title</label>
            <input type="text" id="scrape-edit-title" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select id="scrape-edit-category" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-semibold">
                <option value="Brass Sculptures & Diyas">Brass Sculptures &amp; Diyas</option>
                <option value="Handloom Textiles & Sarees">Handloom Textiles &amp; Sarees</option>
                <option value="Heritage Paintings & Art">Heritage Paintings &amp; Art</option>
                <option value="Ceramics & Pottery">Ceramics &amp; Pottery</option>
                <option value="Woodcraft & Carvings">Woodcraft &amp; Carvings</option>
                <option value="Eco-friendly Festive Decor">Eco-friendly Festive Decor</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Suggested HSN &amp; GST</label>
              <input type="text" id="scrape-edit-hsn" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono"/>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Extracted Price (₹)</label>
              <input type="number" id="scrape-edit-price" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
            </div>
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Extracted MRP (₹)</label>
              <input type="number" id="scrape-edit-mrp" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-bold"/>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Extracted Rich Description</label>
            <textarea id="scrape-edit-description" rows="2" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-xs"></textarea>
          </div>

          <!-- Extracted Specifications -->
          <div>
            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Extracted Specifications (Key-Value)</label>
            <div id="scrape-edit-specs-list" class="space-y-1.5 p-2.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-[11px]">
              <!-- Populated dynamically -->
            </div>
          </div>

          <!-- Extracted Media & Video Preview -->
          <div class="flex items-center gap-3 pt-1">
            <img id="scrape-preview-img" src="" alt="Extracted" class="w-14 h-14 rounded-xl object-cover border-2 border-purple-500 shrink-0"/>
            <div class="flex-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div>High-res image extracted &amp; scheduled for lossless WebP optimization (78% compression).</div>
              <div class="text-[10px] text-purple-600 dark:text-purple-400 font-mono mt-0.5">Cover Image Confirmed</div>
            </div>
          </div>

          <!-- Save to Catalog Button -->
          <div class="pt-2">
            <button type="button" onclick="window.saveScrapedProductToCatalog()" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">cloud_upload</span>
              <span>Save &amp; Publish to Live Storefront Catalog</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  </div>
`;

// Replace url-import-modal
const oldUrlModalStart = code.indexOf('<!-- 1-CLICK URL SCRAPER IMPORT MODAL -->');
if (oldUrlModalStart !== -1) {
  const oldUrlModalEnd = code.indexOf('<!-- BULK PRODUCTS UPLOAD MODAL -->', oldUrlModalStart);
  if (oldUrlModalEnd !== -1) {
    code = code.slice(0, oldUrlModalStart) + editableUrlScraperModalHtml + '\n\n  ' + code.slice(oldUrlModalEnd);
  }
}

fs.writeFileSync(targetFile, code, 'utf8');
console.log('Successfully patched build_seller_catalog.cjs structure with modals!');

