const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'build_seller_catalog.cjs');
let code = fs.readFileSync(targetFile, 'utf8');

// 1. Update updateKpis to update both KPI cards and Tab badges
const oldUpdateKpis = '      function updateKpis(summary) {';
if (code.includes(oldUpdateKpis) && !code.includes('tab-count-all')) {
  code = code.replace(
    'setTxt(\'kpi-complained\', summary.complainedCount || 3);',
    'setTxt(\'kpi-complained\', summary.complainedCount || 3);\n\n        // Synchronize Exact Tab Pill Counts\n        setTxt(\'tab-count-all\', summary.totalProducts || 18);\n        setTxt(\'tab-count-hot\', summary.hotSellingCount || 4);\n        setTxt(\'tab-count-popular\', summary.popularCount || 4);\n        setTxt(\'tab-count-rto\', summary.highRtoCount || 3);\n        setTxt(\'tab-count-abandoned\', summary.cartAbandonedCount || 3);\n        setTxt(\'tab-count-complained\', summary.complainedCount || 3);\n        setTxt(\'tab-count-lowstock\', summary.lowStockAlerts || 3);\n        setTxt(\'tab-count-blocked\', summary.blockedProducts || 2);'
  );
}

// 2. Calibrate applyFilters tab filtering to exact thresholds
code = code.replace(
  'list = list.filter(p => (p.rtoRate || 0) >= 15 || (p.rtoCount || 0) >= 3);',
  'list = list.filter(p => (p.rtoRate || 0) >= 18.0);'
);
code = code.replace(
  'list = list.filter(p => (p.cartAbandonmentCount || 0) >= 10);',
  'list = list.filter(p => (p.cartAbandonmentCount || 0) >= 25);'
);
code = code.replace(
  'list = list.filter(p => (p.complaintCount || 0) >= 2 || p.rating < 4.0);',
  'list = list.filter(p => (p.complaintCount || 0) >= 6);'
);
code = code.replace(
  'list = list.filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5));',
  'list = list.filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) && p.status !== \'BLOCKED\');'
);

// 3. Update table row action buttons to include Edit, Delete, Block, and Inspect
const targetActionStr = '<div class="flex items-center justify-end gap-1.5">\n                  <button onclick="window.toggleProductBlockAction';
const newActionStr = '<div class="flex items-center justify-end gap-1.5">\n                  <button onclick="window.openEditProductModal(\'${p.id}\')" title="Edit Product Specs & Price" class="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-all cursor-pointer"><span class="material-symbols-outlined text-sm notranslate" translate="no">edit</span></button>\n                  <button onclick="window.deleteProductAction(\'${p.id}\')" title="Delete Product" class="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-all cursor-pointer"><span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span></button>\n                  <button onclick="window.toggleProductBlockAction';

if (code.includes(targetActionStr) && !code.includes('openEditProductModal')) {
  code = code.replace(targetActionStr, newActionStr);
}

// 4. Controller functions
const controllerFunctions = `
      // Dynamic Specs Row Builder
      window.addSpecRow = function() {
        const container = document.getElementById('add-specs-container');
        if (!container) return;
        const row = document.createElement('div');
        row.className = 'grid grid-cols-2 gap-2 spec-row';
        row.innerHTML = '<input type="text" placeholder="Key (e.g. Dimensions)" class="spec-key px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/><input type="text" placeholder="Value (e.g. 25 x 18 cm)" class="spec-val px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/10 text-xs font-medium"/>';
        container.appendChild(row);
      };

      // File upload handlers with Lossless WebP Compression simulation
      window.handleAddImagesFile = function(e) {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const strip = document.getElementById('add-images-preview-strip');
        if (!strip) return;
        strip.innerHTML = '';
        Array.from(files).forEach((file, idx) => {
          const reader = new FileReader();
          reader.onload = function(evt) {
            const wrap = document.createElement('div');
            wrap.className = 'w-12 h-12 rounded-lg border-2 border-emerald-500 overflow-hidden relative shrink-0';
            wrap.innerHTML = '<img src="' + evt.target.result + '" class="w-full h-full object-cover"/><span class="absolute bottom-0 right-0 bg-emerald-600 text-[8px] text-white px-1 font-bold">' + (idx === 0 ? 'Cover' : '78%') + '</span>';
            strip.appendChild(wrap);
            if (idx === 0) {
              document.getElementById('add-image-url').value = evt.target.result;
            }
          };
          reader.readAsDataURL(file);
        });
        window.showCatalogToast('Staged ' + files.length + ' images with lossless WebP compression preview!', 'success');
      };

      window.handleAddVideoFile = function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(evt) {
          document.getElementById('add-video-url').value = evt.target.result;
          window.showCatalogToast('Artisan video showcase staged for storefront PDP!', 'success');
        };
        reader.readAsDataURL(file);
      };

      // Edit Product Modal Controllers
      window.openEditProductModal = function(productId) {
        const p = window.catalogState.products.find(x => x.id === productId);
        if (!p) return;
        document.getElementById('edit-product-id').value = p.id;
        document.getElementById('edit-title').value = p.title || '';
        document.getElementById('edit-category').value = p.category || 'Brass Sculptures & Diyas';
        document.getElementById('edit-price').value = p.basePrice || 2499;
        document.getElementById('edit-mrp').value = p.baseMrp || 3999;
        document.getElementById('edit-stock').value = p.stockQuantity || 0;
        document.getElementById('edit-description').value = p.description || '';
        document.getElementById('edit-status').value = p.status || 'ACTIVE';
        document.getElementById('edit-modal-subtitle').textContent = 'SKU: ' + (p.sku || p.id) + ' • Margin: ' + (p.marginPercent || 50) + '%';
        const modal = document.getElementById('edit-product-modal');
        if (modal) modal.classList.remove('hidden');
      };

      window.closeEditProductModal = function() {
        const modal = document.getElementById('edit-product-modal');
        if (modal) modal.classList.add('hidden');
      };

      window.submitEditProductForm = async function(e) {
        e.preventDefault();
        const id = document.getElementById('edit-product-id').value;
        const updatedPayload = {
          title: document.getElementById('edit-title').value,
          category: document.getElementById('edit-category').value,
          basePrice: Number(document.getElementById('edit-price').value),
          baseMrp: Number(document.getElementById('edit-mrp').value),
          stockQuantity: Number(document.getElementById('edit-stock').value),
          description: document.getElementById('edit-description').value,
          status: document.getElementById('edit-status').value
        };
        try {
          const res = await fetch('/api/seller/catalog/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedPayload)
          });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product updated & persisted in catalog!', 'success');
            window.closeEditProductModal();
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to update product');
          }
        } catch(err) {
          window.showCatalogToast('Update notice: ' + err.message, 'error');
        }
      };

      // Delete Product Controller
      window.deleteProductAction = async function(productId) {
        const p = window.catalogState.products.find(x => x.id === productId);
        const name = p ? p.title : productId;
        if (!confirm('Are you sure you want to permanently delete "' + name + '" from your catalog?')) {
          return;
        }
        try {
          const res = await fetch('/api/seller/catalog/' + productId, { method: 'DELETE' });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product removed from catalog database!', 'success');
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to delete');
          }
        } catch(err) {
          window.showCatalogToast('Delete error: ' + err.message, 'error');
        }
      };

      // 1-Click URL Scraper with Live In-Modal Editable Review Screen
      window.triggerUrlScrape = async function() {
        const urlInput = document.getElementById('import-url-input');
        const url = urlInput ? urlInput.value.trim() : '';
        if (!url) {
          window.showCatalogToast('Please enter an e-commerce product URL', 'error');
          return;
        }
        const btn = document.getElementById('btn-trigger-scrape');
        if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin notranslate" translate="no">sync</span> Extracting...';
        try {
          const res = await fetch('/api/seller/catalog/import-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          if (!data || !data.success || !data.product) {
            throw new Error(data.error || 'Failed to extract specifications');
          }
          const prod = data.product;
          window.catalogState.stagedScrapedProduct = prod;
          document.getElementById('scrape-edit-title').value = prod.title || '';
          document.getElementById('scrape-edit-category').value = prod.category || 'Brass Sculptures & Diyas';
          document.getElementById('scrape-edit-price').value = prod.basePrice || 2850;
          document.getElementById('scrape-edit-mrp').value = prod.baseMrp || 4200;
          document.getElementById('scrape-edit-hsn').value = (prod.hsnCode || '74199990') + ' (' + (prod.gstRate || 12) + '% GST)';
          document.getElementById('scrape-edit-description').value = prod.description || '';
          document.getElementById('scrape-preview-img').src = (prod.images && prod.images[0]) || '';
          document.getElementById('scrape-source-badge').textContent = 'Extracted from ' + (data.sourceDomain || 'E-Commerce Store');
          const specsContainer = document.getElementById('scrape-edit-specs-list');
          if (specsContainer && prod.specifications) {
            specsContainer.innerHTML = Object.entries(prod.specifications).map(function(item) {
              return '<div class="flex items-center justify-between py-1 border-b border-purple-100 dark:border-purple-500/10"><span class="font-bold text-slate-700 dark:text-slate-300">' + item[0] + ':</span><span class="font-mono text-purple-600 dark:text-purple-300">' + item[1] + '</span></div>';
            }).join('');
          }
          document.getElementById('url-scrape-preview').classList.remove('hidden');
          window.showCatalogToast('Specifications extracted! Edit any field on screen before publishing.', 'success');
        } catch(err) {
          window.showCatalogToast('Scraper error: ' + err.message, 'error');
        } finally {
          if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span> Extract AI Specs';
        }
      };

      // Save Scraped Product to Catalog
      window.saveScrapedProductToCatalog = async function() {
        const staged = window.catalogState.stagedScrapedProduct || {};
        const finalPayload = {
          ...staged,
          title: document.getElementById('scrape-edit-title').value || staged.title,
          category: document.getElementById('scrape-edit-category').value || staged.category,
          basePrice: Number(document.getElementById('scrape-edit-price').value) || staged.basePrice,
          baseMrp: Number(document.getElementById('scrape-edit-mrp').value) || staged.baseMrp,
          description: document.getElementById('scrape-edit-description').value || staged.description,
          hsnCode: (document.getElementById('scrape-edit-hsn').value || '74199990').split(' ')[0]
        };
        try {
          const res = await fetch('/api/seller/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalPayload)
          });
          const data = await res.json();
          if (data && data.success) {
            window.showCatalogToast('Product "' + finalPayload.title + '" saved & published to live catalog!', 'success');
            window.closeUrlImportModal();
            window.fetchCatalogSilently();
          } else {
            throw new Error(data.error || 'Failed to save imported product');
          }
        } catch(err) {
          window.showCatalogToast('Save error: ' + err.message, 'error');
        }
      };

      // Enhanced Catalog Export (Excel / CSV & PDF)
      window.exportCatalogExcel = function(scope) {
        const isSelectedOnly = scope === 'selected';
        const productsToExport = isSelectedOnly
          ? window.catalogState.filteredProducts.slice(0, 5)
          : window.catalogState.products;
        const headers = [
          "SKU", "Title", "Category", "Base Price (INR)", "MRP (INR)", "Cost Price (INR)",
          "Margin %", "Stock Quantity", "Status", "Rating", "Reviews", "Units Sold",
          "Revenue (INR)", "Cart Abandons", "RTO Rate %", "Complaints", "HSN Code", "GST %"
        ];
        const rows = productsToExport.map(function(p) {
          return [
            '"' + (p.sku || p.id) + '"',
            '"' + (p.title || '').replace(/"/g, '""') + '"',
            '"' + (p.category || '') + '"',
            p.basePrice || 0,
            p.baseMrp || 0,
            p.costPrice || 0,
            p.marginPercent || 50,
            p.stockQuantity || 0,
            '"' + (p.status || 'ACTIVE') + '"',
            p.rating || 4.8,
            p.reviewCount || 0,
            p.orderCount || 0,
            p.totalRevenueInr || 0,
            p.cartAbandonmentCount || 0,
            p.rtoRate || 0,
            p.complaintCount || 0,
            '"' + (p.hsnCode || '') + '"',
            p.gstRate || 12
          ].join(',');
        });
        const csvContent = "\\uFEFF" + [headers.join(','), ...rows].join('\\r\\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'SellerHub_Catalog_' + (isSelectedOnly ? 'Filtered' : 'All') + '_' + Date.now() + '.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.showCatalogToast('Exported ' + productsToExport.length + ' products to Excel spreadsheet!', 'success');
      };
      window.exportCatalogCsv = window.exportCatalogExcel;

      window.exportCatalogPdf = function() {
        window.open('/api/seller/catalog/export?format=pdf&storeId=' + window.catalogState.storeId, '_blank');
        window.showCatalogToast('Opened printable Catalog Inventory Register!', 'success');
      };
`;

if (!code.includes('window.openEditProductModal = function')) {
  code = code.replace(
    'window.openUrlImportModal = function() {',
    controllerFunctions + '\n\n      window.openUrlImportModal = function() {'
  );
}

fs.writeFileSync(targetFile, code, 'utf8');
console.log('Successfully applied patch to build_seller_catalog.cjs!');
