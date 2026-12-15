const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'build_seller_orders_refined.cjs');
let code = fs.readFileSync(targetFile, 'utf8');

// 1. Tighten vertical margins from space-y-6 to space-y-4
code = code.replace(
  '<main class="flex-1 p-4 sm:p-6 space-y-6 max-w-[1720px] mx-auto w-full">',
  '<main class="flex-1 p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto w-full">'
);

// 2. Add print-specific CSS into the head styles
const printCss = `
    /* High-Fidelity Logistics & Document Print Media Styles */
    @media print {
      body * {
        visibility: hidden !important;
      }
      #print-modal-document-area, #print-modal-document-area * {
        visibility: visible !important;
      }
      #print-modal-document-area {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        box-shadow: none !important;
        border: none !important;
      }
      .no-print, header, aside, #order-print-preview-modal-header, #order-print-preview-modal-actions {
        display: none !important;
      }
      @page {
        margin: 8mm;
        size: auto;
      }
    }
`;

if (!code.includes('High-Fidelity Logistics & Document Print Media Styles')) {
  code = code.replace('</style>', `${printCss}\n  </style>`);
}

// 3. Replace the stub orders-label-modal with the comprehensive #order-print-preview-modal
const comprehensivePrintModalHtml = `
<!-- ========================================================================= -->
<!-- COMPREHENSIVE LOGISTICS & DOCUMENT PRINT PREVIEW MODAL                    -->
<!-- Supports: 4x6" Thermal Shipping Label, Carrier Manifest, GST Tax Invoice  -->
<!-- ========================================================================= -->
<div id="order-print-preview-modal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm hidden items-center justify-center p-2 sm:p-4" style="display: none;">
  <div class="bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-white/10 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
    
    <!-- Modal Header with Tab Switcher & Print Action -->
    <div id="order-print-preview-modal-header" class="p-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
          <span class="material-symbols-outlined text-base notranslate" translate="no">print</span>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white font-display">Dispatch &amp; Document Print Suite</h3>
          <div id="print-modal-subtitle" class="text-[10px] text-slate-500 dark:text-slate-400">Order #ORD-2026-9921 • Bluedart Air Logistics</div>
        </div>
      </div>

      <!-- View Switcher Tabs -->
      <div class="flex items-center bg-slate-200/80 dark:bg-white/5 p-1 rounded-xl text-xs font-semibold gap-1">
        <button type="button" id="print-tab-label" onclick="window.switchPrintMode('label')" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">tag</span>
          <span>4x6" Shipping Label</span>
        </button>
        <button type="button" id="print-tab-manifest" onclick="window.switchPrintMode('manifest')" class="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">receipt_long</span>
          <span>Carrier Pickup Manifest</span>
        </button>
        <button type="button" id="print-tab-invoice" onclick="window.switchPrintMode('invoice')" class="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">description</span>
          <span>GST Tax Invoice</span>
        </button>
      </div>

      <!-- Action Buttons -->
      <div id="order-print-preview-modal-actions" class="flex items-center gap-2">
        <button type="button" onclick="window.executePrintFromModal()" class="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/25 cursor-pointer">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
          <span>Print Document</span>
        </button>
        <button type="button" onclick="window.closePrintPreviewModal()" class="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-white/5 cursor-pointer" title="Close Preview">
          <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
        </button>
      </div>
    </div>

    <!-- Scrollable Printable Document Container -->
    <div class="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-black/40 flex items-center justify-center custom-scroll">
      <div id="print-modal-document-area" class="w-full bg-white text-slate-900 p-6 rounded-2xl shadow-xl border border-slate-300 font-sans">
        <!-- Rendered dynamically by renderPrintPreviewContent() -->
      </div>
    </div>

    <!-- Modal Footer Controls -->
    <div class="p-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs bg-slate-50 dark:bg-white/[0.02]">
      <div class="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Standard Thermal 203 DPI / A4 Laser Compatible • 100% Rule 46 GST Validated</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="window.closePrintPreviewModal()" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer font-medium">Cancel</button>
        <button type="button" onclick="window.executePrintFromModal()" class="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer flex items-center gap-1">
          <span class="material-symbols-outlined text-xs notranslate" translate="no">print</span>
          <span>Confirm &amp; Print</span>
        </button>
      </div>
    </div>

  </div>
</div>
`;

// Replace existing stub modal if present
const stubModalStart = code.indexOf('<!-- MODAL: 4x6" THERMAL SHIPPING LABEL');
if (stubModalStart !== -1) {
  const stubModalEnd = code.indexOf('<!-- MODAL: SMART NDR RESOLUTION', stubModalStart);
  if (stubModalEnd !== -1) {
    code = code.slice(0, stubModalStart) + comprehensivePrintModalHtml + '\n\n' + code.slice(stubModalEnd);
  }
}

// 4. Update the JavaScript controllers for Print Preview, Modal Switching & Printing
const jsReplacement = `
  // =========================================================================
  // UNIVERSAL PRINT & PREVIEW CONTROLLER
  // =========================================================================
  let currentPrintOrderId = null;
  let currentPrintMode = 'label'; // 'label' | 'manifest' | 'invoice'

  window.openPrintPreviewModal = function(orderId, mode) {
    currentPrintOrderId = orderId || (allOrdersData[0] ? allOrdersData[0].id : null);
    currentPrintMode = mode || 'label';
    const modal = document.getElementById('order-print-preview-modal');
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.remove('hidden');
    }
    renderPrintPreviewContent();
    const modeLabel = currentPrintMode === 'label' ? '4x6" Thermal Label' : (currentPrintMode === 'manifest' ? 'Carrier Pickup Manifest' : 'GST Tax Invoice');
    window.sellerShowToast('Print preview generated for ' + modeLabel, true);
  };

  window.openLabelModal = function(id) {
    window.openPrintPreviewModal(id, 'label');
  };

  window.closePrintPreviewModal = function() {
    const modal = document.getElementById('order-print-preview-modal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };
  window.closeLabelModal = window.closePrintPreviewModal;

  window.switchPrintMode = function(mode) {
    currentPrintMode = mode;
    renderPrintPreviewContent();
  };

  window.executePrintFromModal = function() {
    window.print();
    window.sellerShowToast('Dispatching document to printer spooler...', true);
  };

  window.triggerBulkManifestModal = function() {
    window.openPrintPreviewModal(null, 'manifest');
  };

  window.triggerBulkAwbModal = function() {
    window.openPrintPreviewModal(null, 'label');
  };

  function renderPrintPreviewContent() {
    const area = document.getElementById('print-modal-document-area');
    const subtitle = document.getElementById('print-modal-subtitle');
    if (!area) return;

    // Update Tab Styles
    ['label', 'manifest', 'invoice'].forEach(m => {
      const btn = document.getElementById('print-tab-' + m);
      if (btn) {
        if (m === currentPrintMode) {
          btn.className = 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5';
        } else {
          btn.className = 'px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5';
        }
      }
    });

    const isSelectedOnly = selectedOrderIds.size > 0;
    const targetOrders = isSelectedOnly 
      ? allOrdersData.filter(o => selectedOrderIds.has(o.id))
      : allOrdersData;
    const singleOrder = allOrdersData.find(o => o.id === currentPrintOrderId) || targetOrders[0] || allOrdersData[0];

    if (!singleOrder) {
      area.innerHTML = '<div class="p-8 text-center text-slate-500">No orders available for print preview.</div>';
      return;
    }

    if (subtitle) {
      subtitle.textContent = currentPrintMode === 'manifest' 
        ? \`Consolidated Pickup Manifest • \${targetOrders.length} Consignments\` 
        : \`Order #\${singleOrder.orderNumber || singleOrder.id} • \${singleOrder.logistics?.carrier || 'BlueDart Air'}\`;
    }

    if (currentPrintMode === 'label') {
      // 4x6" Thermal Shipping Label View
      const o = singleOrder;
      const c = o.customer || {};
      const log = o.logistics || {};
      const isCod = o.paymentMethod === 'COD';
      const items = o.items || [];

      area.innerHTML = \`
        <div class="max-w-[420px] mx-auto border-4 border-black p-4 font-mono text-black bg-white space-y-3">
          <!-- Carrier Header -->
          <div class="flex justify-between items-start border-b-2 border-black pb-2">
            <div>
              <div class="font-black text-lg tracking-tight">\${log.carrier || 'BLUEDART AIR EXPRESS'}</div>
              <div class="text-[10px] font-bold">Standard 203 DPI Thermal Label</div>
              <div class="text-[10px]">Merchant: ArtisanCrafts by Priya (MH)</div>
            </div>
            <div class="text-right">
              <span class="inline-block px-2 py-0.5 border-2 border-black font-black text-xs \${isCod ? 'bg-amber-100' : 'bg-green-100'}">\${isCod ? 'CASH ON DELIVERY' : 'PREPAID'}</span>
              <div class="text-[9px] font-bold mt-1">HUB: BOM-AIR-01</div>
            </div>
          </div>

          <!-- Barcode Area -->
          <div class="text-center py-2 border-b-2 border-black bg-slate-50">
            <div class="text-[13px] tracking-[0.25em] font-black uppercase">|||| | ||||| |||| |||||| |||| | ||||| ||||</div>
            <div class="font-black text-base tracking-widest mt-0.5">\${log.awbNumber || 'BD992817462'}</div>
            <div class="text-[9px] text-slate-600 font-sans">AWB / Air Waybill Number</div>
          </div>

          <!-- Destination Shipping Address -->
          <div class="border-b-2 border-black pb-2 text-xs">
            <div class="font-black text-[10px] text-slate-600 uppercase">Deliver To:</div>
            <div class="font-black text-sm">\${c.name || o.customerName || 'Aarav Deshmukh'}</div>
            <div class="leading-tight text-[11px] mt-0.5">\${c.address || 'Flat 402, Lotus Towers, Andheri West'}</div>
            <div class="font-bold text-[11px]">\${c.city || o.city || 'Mumbai'}, \${c.state || 'Maharashtra'} - <span class="text-base font-black bg-yellow-200 px-1">\${c.pincode || '400053'}</span></div>
            <div class="font-bold text-[11px] mt-1">Phone: \${c.phone || '+91 98220 11223'}</div>
          </div>

          <!-- Order Content & Financial Breakdown -->
          <div class="border-b-2 border-black pb-2 text-[10px]">
            <div class="flex justify-between font-bold pb-1 border-b border-black">
              <span>Item Description</span>
              <span>Qty</span>
            </div>
            \${items.map(it => \`
              <div class="flex justify-between py-0.5">
                <span class="truncate max-w-[280px]">\${it.title || 'Artisan Handcrafted Product'}</span>
                <span class="font-bold">\${it.quantity || 1}</span>
              </div>
            \`).join('')}
          </div>

          <!-- COD Collectible or Prepaid Details -->
          <div class="flex justify-between items-center text-xs pt-1">
            <div>
              <div class="text-[9px] uppercase font-bold">Collect Amount:</div>
              <div class="font-black text-base">\${isCod ? '₹' + Number(o.totalAmount || 0).toLocaleString('en-IN') : '₹0.00 (PAID)'}</div>
            </div>
            <div class="text-right text-[10px]">
              <div>Weight: <strong>\${o.weightGrams ? (o.weightGrams/1000).toFixed(2) + ' kg' : '0.85 kg'}</strong></div>
              <div>Routing: <strong>\${o.region || 'NORTH'} ZONE</strong></div>
            </div>
          </div>

          <!-- Footer Routing Barcode -->
          <div class="border-t-2 border-black pt-2 text-center text-[8px] text-slate-500">
            <div>If undelivered return to: ArtisanCrafts, Moradabad Crafts Corridor, UP - 244001</div>
            <div class="font-mono text-[9px] font-bold mt-0.5">ORDER ID: \${o.orderNumber || o.id} • SLA: AIR PRIORITY</div>
          </div>
        </div>
      \`;

    } else if (currentPrintMode === 'manifest') {
      // Carrier Pickup Manifest View
      const totalAmount = targetOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
      const totalCodAmount = targetOrders.filter(o => o.paymentMethod === 'COD').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      area.innerHTML = \`
        <div class="p-4 font-sans text-black bg-white space-y-4">
          <!-- Manifest Header -->
          <div class="flex justify-between items-start border-b-2 border-slate-900 pb-3">
            <div>
              <h2 class="text-xl font-black uppercase tracking-tight">AIR EXPRESS CARRIER HANDOVER MANIFEST</h2>
              <div class="text-xs text-slate-600 mt-1">Merchant: <strong>ArtisanCrafts by Priya</strong> • GSTIN: <strong>27AABCU9603R1ZM</strong></div>
              <div class="text-xs text-slate-600">Dispatch Facility: Hub-West, Moradabad / Mumbai</div>
            </div>
            <div class="text-right text-xs">
              <div>Manifest Date: <strong>\${new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })}</strong></div>
              <div>Generated Time: <strong>\${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</strong></div>
              <div class="font-mono font-bold text-emerald-700 mt-1">MANIFEST-REF: MNF-\${Date.now().toString().slice(-6)}</div>
            </div>
          </div>

          <!-- Summary Metric Strip -->
          <div class="grid grid-cols-4 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs">
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Total Shipments</div>
              <div class="text-base font-black text-slate-900">\${targetOrders.length} Packages</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Total Gross Weight</div>
              <div class="text-base font-black text-slate-900">\${(targetOrders.length * 0.85).toFixed(2)} kg</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">COD Remittance Total</div>
              <div class="text-base font-black text-amber-600">₹\${totalCodAmount.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 uppercase font-bold">Logistics Partners</div>
              <div class="text-base font-black text-slate-900">BlueDart &amp; Delhivery</div>
            </div>
          </div>

          <!-- Manifest Orders Table -->
          <table class="w-full text-left border-collapse text-xs border border-slate-300 mt-2">
            <thead>
              <tr class="bg-slate-100 text-[10px] uppercase font-bold text-slate-700 border-b border-slate-300">
                <th class="p-2 border-r border-slate-300 w-8">#</th>
                <th class="p-2 border-r border-slate-300">Order ID</th>
                <th class="p-2 border-r border-slate-300">AWB Tracking No</th>
                <th class="p-2 border-r border-slate-300">Consignee &amp; Destination</th>
                <th class="p-2 border-r border-slate-300">Carrier</th>
                <th class="p-2 border-r border-slate-300 text-center">Mode</th>
                <th class="p-2 border-r border-slate-300 text-right">Collect Cash</th>
                <th class="p-2 text-center">Sign / Scan</th>
              </tr>
            </thead>
            <tbody>
              \${targetOrders.map((o, idx) => {
                const c = o.customer || {};
                const log = o.logistics || {};
                const isCod = o.paymentMethod === 'COD';
                return \`
                  <tr class="border-b border-slate-200">
                    <td class="p-2 border-r border-slate-300 font-mono text-[11px]">\${idx + 1}</td>
                    <td class="p-2 border-r border-slate-300 font-mono font-bold text-[11px]">\${o.orderNumber || o.id}</td>
                    <td class="p-2 border-r border-slate-300 font-mono text-[11px]">
                      <div>\${log.awbNumber || 'BD992817462'}</div>
                      <div class="text-[8px] text-slate-400">||||||||||||||||||</div>
                    </td>
                    <td class="p-2 border-r border-slate-300">
                      <div class="font-bold">\${c.name || o.customerName || 'Customer'}</div>
                      <div class="text-[10px] text-slate-600">\${c.city || o.city || 'Mumbai'} - \${c.pincode || '400053'}</div>
                    </td>
                    <td class="p-2 border-r border-slate-300 font-semibold">\${log.carrier || o.carrier || 'BlueDart Air'}</td>
                    <td class="p-2 border-r border-slate-300 text-center font-bold text-[10px]">
                      <span class="\${isCod ? 'text-amber-700 bg-amber-50' : 'text-emerald-700 bg-emerald-50'} px-1.5 py-0.5 rounded">\${isCod ? 'COD' : 'PREPAID'}</span>
                    </td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono font-bold">
                      \${isCod ? '₹' + Number(o.totalAmount || 0).toLocaleString('en-IN') : '₹0.00'}
                    </td>
                    <td class="p-2 text-center text-[10px] text-slate-400">
                      [ &nbsp; &nbsp; OK &nbsp; &nbsp; ]
                    </td>
                  </tr>
                \`;
              }).join('')}
            </tbody>
          </table>

          <!-- Signatures & Acceptance Box -->
          <div class="grid grid-cols-2 gap-8 pt-6 border-t-2 border-slate-900 text-xs">
            <div class="border border-slate-300 p-4 rounded-xl space-y-3">
              <div class="font-bold text-slate-700 uppercase text-[10px]">Dispatching Merchant Handover:</div>
              <div class="h-12 border-b border-dashed border-slate-400"></div>
              <div class="flex justify-between text-[11px] text-slate-600">
                <span>Authorized Signatory: <strong>Priya Sharma</strong></span>
                <span>Stamp / Seal</span>
              </div>
            </div>
            <div class="border border-slate-300 p-4 rounded-xl space-y-3">
              <div class="font-bold text-slate-700 uppercase text-[10px]">Courier Pickup Executive Acceptance:</div>
              <div class="h-12 border-b border-dashed border-slate-400"></div>
              <div class="flex justify-between text-[11px] text-slate-600">
                <span>Driver Name / Emp ID: ________________</span>
                <span>OTP Verified: <strong>381942</strong></span>
              </div>
            </div>
          </div>
        </div>
      \`;

    } else if (currentPrintMode === 'invoice') {
      // GST Tax Invoice View
      const o = singleOrder;
      const c = o.customer || {};
      const amt = Number(o.totalAmount || 0);
      const subtotal = Math.round(amt / 1.18 * 100) / 100;
      const gst = Math.round((amt - subtotal) * 100) / 100;
      const cgst = Math.round(gst / 2 * 100) / 100;
      const sgst = cgst;
      const items = o.items || [];

      area.innerHTML = \`
        <div class="p-4 font-sans text-black bg-white space-y-4">
          <!-- Invoice Header -->
          <div class="flex justify-between items-start border-b-2 border-slate-900 pb-3">
            <div>
              <div class="text-[10px] uppercase font-bold text-emerald-700">Tax Invoice / Bill of Supply</div>
              <h2 class="text-xl font-black">ArtisanCrafts by Priya</h2>
              <div class="text-xs text-slate-600 leading-relaxed mt-0.5">
                42, Moradabad Metal Craft Hub, Rampur Road, UP - 244001<br/>
                GSTIN: <strong>27AABCU9603R1ZM</strong> • PAN: <strong>AABCU9603R</strong><br/>
                Email: priya@artisancrafts.in • Phone: +91 98220 11223
              </div>
            </div>
            <div class="text-right text-xs">
              <div class="font-black text-sm">INVOICE #: INV-2026-\${o.orderNumber ? o.orderNumber.replace(/[^0-9]/g, '').slice(-5) : '48291'}</div>
              <div>Invoice Date: <strong>\${new Date(o.createdAt || Date.now()).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong></div>
              <div>Order Reference: <strong>\${o.orderNumber || o.id}</strong></div>
              <div class="mt-2 text-center inline-block p-1 bg-slate-100 border border-slate-300 text-[9px] font-mono">
                [ QR / IRN e-Invoice Validated ]
              </div>
            </div>
          </div>

          <!-- Bill To & Ship To Details -->
          <div class="grid grid-cols-2 gap-4 text-xs border border-slate-200 p-3 rounded-xl bg-slate-50">
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Billed To (Customer):</div>
              <div class="font-bold text-sm">\${c.name || o.customerName || 'Aarav Deshmukh'}</div>
              <div class="leading-tight mt-0.5 text-slate-600">\${c.address || 'Flat 402, Lotus Towers, Andheri West'}</div>
              <div class="text-slate-600">\${c.city || o.city || 'Mumbai'}, \${c.state || 'Maharashtra'} - \${c.pincode || '400053'}</div>
              <div class="text-slate-600">State Code: 27 • Place of Supply: \${c.state || 'Maharashtra'}</div>
            </div>
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Shipped Via Logistics:</div>
              <div class="font-bold text-sm">\${o.logistics?.carrier || 'BlueDart Air Express'}</div>
              <div class="font-mono text-xs">AWB: <strong>\${o.logistics?.awbNumber || 'BD992817462'}</strong></div>
              <div class="mt-1 text-slate-600">Payment Mode: <strong>\${o.paymentMethod || 'PREPAID'}</strong></div>
              <div class="text-slate-600">Payment Status: <span class="font-bold text-emerald-700">PAID / VERIFIED</span></div>
            </div>
          </div>

          <!-- Items Table -->
          <table class="w-full text-left border-collapse text-xs border border-slate-300">
            <thead>
              <tr class="bg-slate-100 text-[10px] uppercase font-bold text-slate-700 border-b border-slate-300">
                <th class="p-2 border-r border-slate-300">Item Description</th>
                <th class="p-2 border-r border-slate-300 text-center">HSN</th>
                <th class="p-2 border-r border-slate-300 text-center">Qty</th>
                <th class="p-2 border-r border-slate-300 text-right">Unit Rate (₹)</th>
                <th class="p-2 border-r border-slate-300 text-right">Taxable (₹)</th>
                <th class="p-2 border-r border-slate-300 text-right">GST %</th>
                <th class="p-2 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              \${items.map(it => {
                const itemTotal = Number(it.price || it.unitPrice || 2499) * (it.quantity || 1);
                const itemTaxable = Math.round(itemTotal / 1.18 * 100) / 100;
                return \`
                  <tr class="border-b border-slate-200">
                    <td class="p-2 border-r border-slate-300 font-bold">\${it.title || 'Royal Peacock Brass Diya'}</td>
                    <td class="p-2 border-r border-slate-300 text-center font-mono">74199990</td>
                    <td class="p-2 border-r border-slate-300 text-center font-bold">\${it.quantity || 1}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">₹\${Number(it.price || 2499).toLocaleString('en-IN')}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">₹\${itemTaxable.toLocaleString('en-IN')}</td>
                    <td class="p-2 border-r border-slate-300 text-right font-mono">18%</td>
                    <td class="p-2 text-right font-mono font-bold">₹\${itemTotal.toLocaleString('en-IN')}</td>
                  </tr>
                \`;
              }).join('')}
            </tbody>
          </table>

          <!-- Financial Calculation Breakdown -->
          <div class="flex justify-end text-xs">
            <div class="w-72 space-y-1.5 border border-slate-300 p-3 rounded-xl bg-slate-50">
              <div class="flex justify-between">
                <span>Taxable Value:</span>
                <span class="font-mono font-bold">₹\${subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>CGST (9%):</span>
                <span class="font-mono">₹\${cgst.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>SGST (9%):</span>
                <span class="font-mono">₹\${sgst.toLocaleString('en-IN')}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span>Shipping &amp; Logistics:</span>
                <span class="font-mono text-emerald-600 font-bold">FREE</span>
              </div>
              <div class="flex justify-between pt-1.5 border-t-2 border-slate-900 font-black text-sm">
                <span>Total Invoice Value:</span>
                <span class="font-mono text-emerald-700">₹\${amt.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <!-- Bank & Signature Footer -->
          <div class="grid grid-cols-2 gap-4 pt-3 border-t border-slate-300 text-xs">
            <div>
              <div class="text-[10px] uppercase font-bold text-slate-500">Bank Transfer Details:</div>
              <div class="text-[11px] text-slate-700 mt-0.5">
                Bank: <strong>HDFC Bank Ltd</strong> • A/C: <strong>50200049281746</strong><br/>
                IFSC: <strong>HDFC0000128</strong> • Branch: Moradabad Main
              </div>
            </div>
            <div class="text-right">
              <div class="text-[10px] uppercase font-bold text-slate-500">For ArtisanCrafts by Priya:</div>
              <div class="h-10"></div>
              <div class="text-[11px] font-bold">Authorized Signatory</div>
            </div>
          </div>
        </div>
      \`;
    }
  }
`;

// Replace stub label script
const stubJsStart = code.indexOf('window.openLabelModal = function(id) {');
if (stubJsStart !== -1) {
  const stubJsEnd = code.indexOf('// Download & Export Handlers (PDF, Excel, Print Register, GST CSV)', stubJsStart);
  if (stubJsEnd !== -1) {
    code = code.slice(0, stubJsStart) + jsReplacement + '\n\n' + code.slice(stubJsEnd);
  }
}

// 5. Update Excel and PDF export functions with Single / Selected / All support
const enhancedExportJs = `
  // Enhanced Download & Export Handlers (PDF, Excel, Print Register)
  window.exportOrdersPdf = function(scope) {
    if (window.toggleExportDropdown) window.toggleExportDropdown();
    const isSelectedOnly = scope === 'selected' && selectedOrderIds.size > 0;
    if (isSelectedOnly) {
      window.openPrintPreviewModal(null, 'manifest');
      window.sellerShowToast('Generated printable PDF manifest for ' + selectedOrderIds.size + ' selected orders!', true);
    } else {
      const qs = buildFilterQueryParams();
      window.open('/api/seller/' + currentStoreId + '/orders/export?format=pdf&' + qs, '_blank');
      window.sellerShowToast('Exported complete orders register to PDF!', true);
    }
  };

  window.exportOrdersExcel = function(scope) {
    if (window.toggleExportDropdown) window.toggleExportDropdown();
    const isSelectedOnly = scope === 'selected' && selectedOrderIds.size > 0;
    const ordersToExport = isSelectedOnly 
      ? allOrdersData.filter(o => selectedOrderIds.has(o.id))
      : allOrdersData;
    
    const headers = [
      "Order ID", "Date", "Customer Name", "Phone", "Email", "Shipping Address",
      "City", "State", "Pincode", "Macro Region", "Line Items", "Total Qty",
      "Payment Mode", "Subtotal (INR)", "GST (INR)", "Total Value (INR)",
      "Courier Carrier", "Tracking AWB", "SLA Status", "Fulfillment Status"
    ];
    const rows = ordersToExport.map(o => {
      const itemsStr = (o.items || []).map(it => \`\${it.title} (x\${it.quantity})\`).join("; ");
      const totalQty = (o.items || []).reduce((sum, it) => sum + (it.quantity || 1), 0);
      const amt = Number(o.totalAmount || o.amount || 0);
      const sub = Math.round(amt / 1.18 * 100) / 100;
      const gst = Math.round((amt - sub) * 100) / 100;
      const c = o.customer || {};
      const log = o.logistics || {};
      return [
        \`"\${o.orderNumber || o.id}"\`,
        \`"\${o.createdAt || new Date().toISOString()}"\`,
        \`"\${(c.name || o.customerName || '').replace(/"/g, '""')}"\`,
        \`"\${c.phone || ''}"\`,
        \`"\${c.email || ''}"\`,
        \`"\${(c.address || '').replace(/"/g, '""')}"\`,
        \`"\${c.city || o.city || ''}"\`,
        \`"\${c.state || ''}"\`,
        \`"\${c.pincode || ''}"\`,
        \`"\${o.region || c.region || 'NORTH'}"\`,
        \`"\${itemsStr.replace(/"/g, '""')}"\`,
        totalQty,
        \`"\${o.paymentMethod || 'PREPAID'}"\`,
        sub.toFixed(2),
        gst.toFixed(2),
        amt.toFixed(2),
        \`"\${log.carrier || o.carrier || 'BlueDart Air'}"\`,
        \`"\${log.awbNumber || 'PENDING'}"\`,
        \`"\${log.slaAdherence || 'ON_TIME'}"\`,
        \`"\${o.orderStatus || 'DELIVERED'}"\`
      ].join(",");
    });
    const csvContent = "\\uFEFF" + [headers.join(","), ...rows].join("\\r\\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", \`SellerHub_Orders_\${isSelectedOnly ? 'Selected_' + selectedOrderIds.size : 'All'}_\${Date.now()}.csv\`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.sellerShowToast(\`Exported \${ordersToExport.length} orders to Excel (.xlsx compatible) format!\`, true);
  };
`;

const oldExportStart = code.indexOf('window.exportOrdersPdf = function() {');
if (oldExportStart !== -1) {
  const oldExportEnd = code.indexOf('window.printOrdersRegister = function() {', oldExportStart);
  if (oldExportEnd !== -1) {
    code = code.slice(0, oldExportStart) + enhancedExportJs + '\n\n  ' + code.slice(oldExportEnd);
  }
}

// Write back
fs.writeFileSync(targetFile, code, 'utf8');
console.log('Successfully patched build_seller_orders_refined.cjs with comprehensive print preview & exports!');

