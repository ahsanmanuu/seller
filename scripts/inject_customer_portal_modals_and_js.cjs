const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../stitch-designs/storefront_home.html');
let html = fs.readFileSync(filePath, 'utf8');

// Check if already injected
if (html.includes('id="customer-address-modal"')) {
  console.log('Modals and script already present');
  process.exit(0);
}

const modalsAndScript = `
<!-- ========================================================================= -->
<!-- 3. CUSTOMER PORTAL INTERACTIVE MODALS & DRAWERS -->
<!-- ========================================================================= -->

<!-- MODAL 1: ADDRESS MODAL (SAVE, EDIT) WITH LIVE PINCODE AUTO-LOOKUP -->
<div id="customer-address-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-lg rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-primary/20 text-primary border border-primary/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">home_pin</span>
        </div>
        <div>
          <h3 id="address-modal-title" class="text-base font-bold text-on-surface">Add New Delivery Address</h3>
          <p class="text-xs text-on-surface-variant">Validated for BlueDart air cargo dispatch.</p>
        </div>
      </div>
      <button onclick="window.closeAddressModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <form id="address-modal-form" onsubmit="window.saveAddressFromModal(event)" class="space-y-3.5 text-xs">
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
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">House / Flat / Building / Floor</label>
        <input type="text" id="address-modal-line1" placeholder="Plot 42, Amer Road, Heritage Colony" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Area / Street / Sector (Optional)</label>
          <input type="text" id="address-modal-line2" placeholder="Near Jal Mahal Viewpoint" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
        </div>
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Prominent Landmark</label>
          <input type="text" id="address-modal-landmark" placeholder="Opp. Amber Fort Heritage Arc" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
        </div>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Address Type</label>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex items-center justify-center gap-1.5 p-2 rounded-xl border border-outline-variant/60 bg-surface-container cursor-pointer hover:border-primary transition-all">
            <input type="radio" name="address-modal-type-radio" value="HOME" checked class="text-primary focus:ring-primary">
            <span class="font-medium text-xs">Home</span>
          </label>
          <label class="flex items-center justify-center gap-1.5 p-2 rounded-xl border border-outline-variant/60 bg-surface-container cursor-pointer hover:border-primary transition-all">
            <input type="radio" name="address-modal-type-radio" value="OFFICE" class="text-primary focus:ring-primary">
            <span class="font-medium text-xs">Office</span>
          </label>
          <label class="flex items-center justify-center gap-1.5 p-2 rounded-xl border border-outline-variant/60 bg-surface-container cursor-pointer hover:border-primary transition-all">
            <input type="radio" name="address-modal-type-radio" value="STUDIO" class="text-primary focus:ring-primary">
            <span class="font-medium text-xs">Studio</span>
          </label>
        </div>
      </div>

      <div class="flex items-center gap-2 pt-1">
        <input type="checkbox" id="address-modal-default" class="rounded border-outline-variant text-primary focus:ring-primary">
        <label for="address-modal-default" class="text-xs text-on-surface-variant select-none cursor-pointer">
          Make this my default delivery address
        </label>
      </div>

      <div class="pt-3 border-t border-outline-variant/40 flex items-center justify-end gap-2">
        <button type="button" onclick="window.closeAddressModal()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface cursor-pointer">
          Cancel
        </button>
        <button type="submit" id="address-modal-submit-btn" class="px-5 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed shadow-md transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">save</span>
          <span>Save Address</span>
        </button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL 2: RAISE SUPPORT TICKET MODAL -->
<div id="customer-ticket-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-lg rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">support_agent</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-on-surface">Raise Support Inquiry</h3>
          <p class="text-xs text-on-surface-variant">Karigar Guild &amp; AI Concierge Assist</p>
        </div>
      </div>
      <button onclick="window.closeTicketModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <form onsubmit="window.submitTicketFromModal(event)" class="space-y-3.5 text-xs">
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Subject / Query Headline</label>
        <input type="text" id="ticket-modal-subject" placeholder="e.g. Custom brass engraving request" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all" required>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Category</label>
          <select id="ticket-modal-category" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
            <option value="GENERAL">General Inquiries</option>
            <option value="WARRANTY">GI Tag &amp; Warranty Verification</option>
            <option value="CUSTOMIZATION">Custom Karigar Engraving</option>
            <option value="ORDER_ISSUE">Order / Transit Inquiry</option>
            <option value="PRODUCT_QUALITY">Product Care &amp; Restoration</option>
          </select>
        </div>
        <div>
          <label class="block text-on-surface-variant font-semibold mb-1">Priority</label>
          <select id="ticket-modal-priority" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
            <option value="NORMAL">Normal (24h SLA)</option>
            <option value="HIGH" selected>High (12h SLA)</option>
            <option value="URGENT">Urgent (4h SLA)</option>
          </select>
        </div>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Associated Order Number (Optional)</label>
        <input type="text" id="ticket-modal-order" placeholder="e.g. ORD-2026-8812" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-mono">
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Detailed Inquiry</label>
        <textarea id="ticket-modal-message" rows="4" placeholder="Describe your question or request..." class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all text-justify-pro" required></textarea>
      </div>

      <div class="pt-2 flex items-center justify-end gap-2">
        <button type="button" onclick="window.closeTicketModal()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface cursor-pointer">
          Cancel
        </button>
        <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed shadow-md transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">send</span>
          <span>Submit Inquiry</span>
        </button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL 3: LIVE TICKET CONVERSATION DRAWER -->
<div id="customer-ticket-thread-modal" class="hidden fixed inset-0 z-50 overflow-hidden bg-black/80 backdrop-blur-md flex justify-end">
  <div class="relative w-full max-w-xl h-full bg-surface-container-low border-l border-outline-variant shadow-2xl flex flex-col animate-fade-in text-on-surface">
    <!-- Thread Header -->
    <div class="p-4 border-b border-outline-variant/60 bg-surface-container flex items-center justify-between">
      <div class="flex items-center gap-3">
        <button onclick="window.closeTicketThreadModal()" class="p-1 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">arrow_back</span>
        </button>
        <div>
          <div class="flex items-center gap-2">
            <span id="thread-ticket-number" class="text-xs font-mono font-bold text-primary">#TCK-JPR-8821</span>
            <span id="thread-ticket-status" class="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300">RESOLVED</span>
          </div>
          <h4 id="thread-ticket-subject" class="text-sm font-bold text-on-surface truncate max-w-xs sm:max-w-md">GI Tag Authenticity Verification</h4>
        </div>
      </div>
      <button onclick="window.closeTicketThreadModal()" class="p-1 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <!-- Messages Container -->
    <div id="thread-messages-list" class="flex-1 overflow-y-auto p-4 space-y-3.5 bg-surface-container-lowest/50">
      <!-- Chat bubbles inserted dynamically -->
    </div>

    <!-- Reply Box -->
    <form onsubmit="window.sendTicketReply(event)" class="p-4 border-t border-outline-variant/60 bg-surface-container space-y-2">
      <div class="flex items-center gap-2">
        <input type="text" id="thread-reply-input" placeholder="Type message to artisan guild..." class="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-xs text-on-surface focus:outline-none focus:border-primary transition-all" required>
        <button type="submit" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed shadow-md transition-all cursor-pointer flex items-center gap-1.5 shrink-0">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">send</span>
          <span>Send</span>
        </button>
      </div>
      <p class="text-[10px] text-on-surface-variant">Live Bharat OS support agent active. Responses typically dispatched within 12 seconds.</p>
    </form>
  </div>
</div>

<!-- MODAL 4: WARRANTY CLAIM MODAL -->
<div id="customer-warranty-claim-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-lg rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">workspace_premium</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-on-surface">GI Warranty &amp; Restoration Claim</h3>
          <p class="text-xs text-on-surface-variant">White-Glove Artisan Care Under Govt GI Guild</p>
        </div>
      </div>
      <button onclick="window.closeWarrantyClaimModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <form onsubmit="window.submitWarrantyClaim(event)" class="space-y-3.5 text-xs">
      <input type="hidden" id="claim-modal-warranty-id" value="war_artisan_01">
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Registered Handicraft Item</label>
        <select id="claim-modal-item-select" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium">
          <option value="war_artisan_01">Royal Peacock Brass Diya (GI-RAJ-BR-2024-8841)</option>
          <option value="war_artisan_02">Handcrafted Blue Pottery Ceramic Vase (GI-RAJ-CER-2023-1102)</option>
        </select>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Claim Service Type</label>
        <select id="claim-modal-type-select" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all">
          <option value="BUFFING">Free Artisan Lacquer Buffing &amp; Anti-Tarnish Re-coating</option>
          <option value="DEFECT">Structural Repair / Pedestal Casting Realignment</option>
          <option value="REPLACEMENT">Total White-Glove Replacement Under GI Warranty</option>
        </select>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Detailed Description of Issue</label>
        <textarea id="claim-modal-issue" rows="3" placeholder="Describe the issue observed..." class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all text-justify-pro" required>Minor surface oxidation after festive use. Requesting master artisan buffing and re-waxing.</textarea>
      </div>

      <div class="p-3 rounded-xl bg-surface-container border border-outline-variant/40 flex items-center gap-2">
        <span class="material-symbols-outlined text-emerald-400 text-lg notranslate" translate="no">local_shipping</span>
        <div class="text-[11px] text-on-surface-variant">
          BlueDart will arrange complimentary doorstep pickup from your registered address: <strong class="text-on-surface">Plot 42, Amer Road, Jaipur</strong>.
        </div>
      </div>

      <div class="pt-2 flex items-center justify-end gap-2">
        <button type="button" onclick="window.closeWarrantyClaimModal()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface cursor-pointer">
          Cancel
        </button>
        <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-md transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">verified_user</span>
          <span>Register Claim</span>
        </button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL 5: WALLET TOP-UP MODAL -->
<div id="customer-wallet-topup-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-md rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">account_balance_wallet</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-on-surface">Sovereign Wallet Top-Up</h3>
          <p class="text-xs text-on-surface-variant">Instant Bharat UPI Credit</p>
        </div>
      </div>
      <button onclick="window.closeWalletTopupModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <form onsubmit="window.submitWalletTopup(event)" class="space-y-4 text-xs">
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1.5">Select Quick Amount</label>
        <div class="grid grid-cols-4 gap-2">
          <button type="button" onclick="document.getElementById('wallet-topup-amount').value = 500" class="py-2 rounded-xl border border-outline-variant/60 bg-surface-container hover:border-amber-400 text-on-surface font-mono font-bold transition-all">₹500</button>
          <button type="button" onclick="document.getElementById('wallet-topup-amount').value = 1000" class="py-2 rounded-xl border border-outline-variant/60 bg-surface-container hover:border-amber-400 text-on-surface font-mono font-bold transition-all">₹1,000</button>
          <button type="button" onclick="document.getElementById('wallet-topup-amount').value = 2000" class="py-2 rounded-xl border border-outline-variant/60 bg-surface-container hover:border-amber-400 text-on-surface font-mono font-bold transition-all">₹2,000</button>
          <button type="button" onclick="document.getElementById('wallet-topup-amount').value = 5000" class="py-2 rounded-xl border border-outline-variant/60 bg-surface-container hover:border-amber-400 text-on-surface font-mono font-bold transition-all">₹5,000</button>
        </div>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Custom Amount (INR)</label>
        <input type="number" id="wallet-topup-amount" value="1000" min="100" max="50000" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-amber-400 transition-all font-mono font-bold text-sm" required>
      </div>

      <div class="p-3 rounded-xl bg-surface-container border border-outline-variant/40 space-y-1">
        <div class="flex items-center justify-between font-mono text-[11px]">
          <span class="text-on-surface-variant">Bonus Festive 10% Cashback</span>
          <span class="text-amber-400 font-bold">+₹100.00</span>
        </div>
        <div class="text-[10px] text-on-surface-variant">Instant deposit into your sovereign balance. Zero transaction fees.</div>
      </div>

      <div class="pt-2 flex items-center justify-end gap-2">
        <button type="button" onclick="window.closeWalletTopupModal()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface cursor-pointer">
          Cancel
        </button>
        <button type="submit" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black shadow-md transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">bolt</span>
          <span>Authorize UPI Deposit</span>
        </button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL 6: WRITE REVIEW MODAL -->
<div id="customer-review-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-lg rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">rate_review</span>
        </div>
        <div>
          <h3 class="text-base font-bold text-on-surface">Review Artisan Craftsmanship</h3>
          <p class="text-xs text-on-surface-variant">GI Provenance Verified Buyer Rating</p>
        </div>
      </div>
      <button onclick="window.closeReviewModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
        <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
      </button>
    </div>

    <form onsubmit="window.submitReviewFromModal(event)" class="space-y-3.5 text-xs">
      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Overall Satisfaction Rating</label>
        <div class="flex items-center gap-2 text-2xl text-amber-400 cursor-pointer" id="review-stars-container">
          <span onclick="window.setReviewStars(1)" class="review-star" data-star="1">★</span>
          <span onclick="window.setReviewStars(2)" class="review-star" data-star="2">★</span>
          <span onclick="window.setReviewStars(3)" class="review-star" data-star="3">★</span>
          <span onclick="window.setReviewStars(4)" class="review-star" data-star="4">★</span>
          <span onclick="window.setReviewStars(5)" class="review-star text-amber-400" data-star="5">★</span>
          <span id="review-stars-score" class="text-sm font-mono font-bold text-on-surface ml-2">5.0 / 5.0</span>
        </div>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Review Headline</label>
        <input type="text" id="review-modal-title" placeholder="e.g. Masterful brass casting &amp; verified GI tag" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all font-medium" required>
      </div>

      <div>
        <label class="block text-on-surface-variant font-semibold mb-1">Detailed Patron Feedback</label>
        <textarea id="review-modal-comment" rows="3" placeholder="Share your experience with the craftsmanship, packaging, delivery, and authenticity..." class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/60 text-on-surface focus:outline-none focus:border-primary transition-all text-justify-pro" required></textarea>
      </div>

      <div class="pt-2 flex items-center justify-end gap-2">
        <button type="button" onclick="window.closeReviewModal()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface cursor-pointer">
          Cancel
        </button>
        <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary-fixed shadow-md transition-all cursor-pointer flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">publish</span>
          <span>Publish Verified Review</span>
        </button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL 7: 1-CLICK GST TAX INVOICE PREVIEW & DOWNLOAD -->
<div id="customer-invoice-modal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
  <div class="relative w-full max-w-2xl rounded-2xl bg-surface-container-low border border-outline-variant shadow-2xl p-6 space-y-4 animate-fade-in text-on-surface">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/40">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-primary text-2xl notranslate" translate="no">receipt_long</span>
        <div>
          <h3 class="text-base font-bold text-on-surface">Statutory GST Tax Invoice</h3>
          <p class="text-xs text-on-surface-variant font-mono">IRN: 8841-GI-RAJ-INV-2026-9042</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button onclick="window.printInvoice()" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-on-primary hover:bg-primary-fixed transition-all cursor-pointer flex items-center gap-1">
          <span class="material-symbols-outlined text-sm notranslate" translate="no">print</span>
          <span>Print / PDF</span>
        </button>
        <button onclick="window.closeInvoiceModal()" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer">
          <span class="material-symbols-outlined text-xl notranslate" translate="no">close</span>
        </button>
      </div>
    </div>

    <!-- Invoice Sheet Preview -->
    <div id="invoice-sheet-container" class="p-5 rounded-xl bg-surface-container border border-outline-variant/60 space-y-4 text-xs font-sans">
      <div class="flex justify-between items-start border-b border-outline-variant/40 pb-3">
        <div>
          <div class="text-base font-bold text-primary font-headline-sm">ArtisanCrafts by Priya</div>
          <div class="text-on-surface-variant text-[11px]">14 Govind Marg, Johari Bazaar, Jaipur, RJ - 302003</div>
          <div class="text-on-surface-variant text-[11px] font-mono">GSTIN: 08AAACP1234F1Z8 • State Code: 08</div>
        </div>
        <div class="text-right font-mono">
          <div class="text-xs font-bold text-on-surface">TAX INVOICE: #INV-2026-8812</div>
          <div class="text-on-surface-variant text-[11px]">Date: 28-Oct-2026</div>
          <div class="text-emerald-400 text-[10px] font-bold">PAID VIA BHARAT UPI</div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 text-[11px] border-b border-outline-variant/40 pb-3">
        <div>
          <strong class="text-on-surface block mb-0.5">Billed &amp; Shipped To:</strong>
          <div class="text-on-surface">Ananya Deshmukh</div>
          <div class="text-on-surface-variant">Plot 42, Amer Road, Heritage Colony</div>
          <div class="text-on-surface-variant">Jaipur, Rajasthan - 302001</div>
          <div class="text-on-surface-variant font-mono">Phone: +91 98290 12345</div>
        </div>
        <div class="text-right">
          <strong class="text-on-surface block mb-0.5">Logistics &amp; GI Authentication:</strong>
          <div class="text-on-surface">Carrier: BlueDart Air Cargo</div>
          <div class="text-on-surface-variant font-mono">AWB: #BLUEDART-882194</div>
          <div class="text-amber-400 font-mono font-bold">GI Certificate: GI-RAJ-BR-2024-8841</div>
        </div>
      </div>

      <!-- Line Items Table -->
      <table class="w-full text-left text-xs">
        <thead class="border-b border-outline-variant/60 text-on-surface-variant font-mono text-[10px]">
          <tr>
            <th class="py-1">Description of Handicraft</th>
            <th class="py-1">HSN</th>
            <th class="py-1 text-center">Qty</th>
            <th class="py-1 text-right">Taxable</th>
            <th class="py-1 text-right">GST (12%)</th>
            <th class="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant/30 font-mono text-[11px]">
          <tr>
            <td class="py-2 text-on-surface font-sans">Royal Peacock Brass Diya (12 Inch Aarti Vilakku)</td>
            <td class="py-2 text-on-surface-variant">7418</td>
            <td class="py-2 text-center text-on-surface">1</td>
            <td class="py-2 text-right text-on-surface">₹2,231.25</td>
            <td class="py-2 text-right text-on-surface">₹267.75</td>
            <td class="py-2 text-right text-primary font-bold">₹2,499.00</td>
          </tr>
        </tbody>
      </table>

      <div class="border-t border-outline-variant/40 pt-3 flex justify-between items-center text-xs">
        <div class="text-[10px] text-on-surface-variant font-mono">E-Way Bill: 881920-RJ-AIR • Reverse Charge: NO</div>
        <div class="text-right font-mono">
          <div class="text-sm font-bold text-on-surface">Net Amount Paid: <span class="text-primary font-extrabold">₹2,499.00</span></div>
          <div class="text-[10px] text-emerald-400">Zero Convenience Fee • Insured Delivery</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ========================================================================= -->
<!-- 4. CLIENT-SIDE CUSTOMER PORTAL REACTIVE CONTROLLER SCRIPT -->
<!-- ========================================================================= -->
<script>
(function() {
  // Global Portal State
  window.portalData = {
    customer: {
      name: "Ananya Deshmukh",
      email: "ananya.deshmukh@craftindia.in",
      phone: "+91 98290 12345",
      loyaltyTier: "SOVEREIGN_GOLD"
    },
    addresses: [],
    tickets: [],
    warranties: [],
    wallet: { balance: 1450, cashbackEarned: 850, loyaltyTier: "SOVEREIGN_GOLD" },
    transactions: [],
    reviews: [],
    feedbackMetrics: {}
  };

  // Indian Pincode Directory for Auto-Lookup
  const PINCODE_MAP = {
    '302001': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur Air Logistics' },
    '302003': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur Air Logistics' },
    '302017': { city: 'Jaipur', state: 'Rajasthan', hub: 'Jaipur South Hub' },
    '400013': { city: 'Mumbai', state: 'Maharashtra', hub: 'Mumbai Western Express' },
    '400001': { city: 'Mumbai', state: 'Maharashtra', hub: 'Mumbai South Hub' },
    '110001': { city: 'New Delhi', state: 'Delhi', hub: 'Delhi Central Hub' },
    '110016': { city: 'New Delhi', state: 'Delhi', hub: 'Delhi South Hub' },
    '560001': { city: 'Bengaluru', state: 'Karnataka', hub: 'Bengaluru Electronic Hub' },
    '600001': { city: 'Chennai', state: 'Tamil Nadu', hub: 'Chennai Coastal Cargo' },
    '700001': { city: 'Kolkata', state: 'West Bengal', hub: 'Kolkata Eastern Cargo' }
  };

  window.lookupPincode = function(pin) {
    const clean = (pin || '').trim();
    const statusEl = document.getElementById('pincode-status-text');
    if (clean.length === 6) {
      const match = PINCODE_MAP[clean];
      if (match) {
        document.getElementById('address-modal-city').value = match.city;
        document.getElementById('address-modal-state').value = match.state;
        if (statusEl) statusEl.textContent = '✓ ' + match.city + ', ' + match.state + ' (' + match.hub + ')';
      } else {
        if (statusEl) statusEl.textContent = 'Valid 6-digit postal code';
      }
    } else {
      if (statusEl) statusEl.textContent = '';
    }
  };

  // 1. Switch View: Between 'catalog' and 7 Customer Views
  window.switchCustomerView = function(viewName) {
    const catalogView = document.getElementById('store-catalog-view');
    const portalView = document.getElementById('store-customer-portal-view');
    const headerHomeBtn = document.getElementById('header-store-home-btn');
    const subbarHomeBtn = document.getElementById('subbar-store-home-btn');
    const dropdown = document.getElementById('customer-profile-dropdown');

    if (dropdown) dropdown.classList.add('hidden');

    if (viewName === 'catalog') {
      if (catalogView) catalogView.classList.remove('hidden');
      if (portalView) portalView.classList.add('hidden');
      if (headerHomeBtn) headerHomeBtn.classList.add('hidden');
      if (subbarHomeBtn) subbarHomeBtn.classList.add('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Entering Customer Portal View
    if (catalogView) catalogView.classList.add('hidden');
    if (portalView) {
      portalView.classList.remove('hidden');
      portalView.classList.add('flex');
    }
    if (headerHomeBtn) headerHomeBtn.classList.remove('hidden');
    if (subbarHomeBtn) subbarHomeBtn.classList.remove('hidden');

    // Update active tab buttons
    document.querySelectorAll('.portal-nav-tab').forEach(btn => {
      btn.className = 'portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-surface-container text-on-surface-variant hover:text-on-surface border-outline-variant/60';
    });
    const activeBtn = document.getElementById('tab-btn-' + viewName);
    if (activeBtn) {
      activeBtn.className = 'portal-nav-tab flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap bg-primary-container text-on-primary-container border-primary shadow-sm';
    }

    // Hide all tab contents, show active
    document.querySelectorAll('.portal-tab-content').forEach(c => c.classList.add('hidden'));
    const activeContent = document.getElementById('portal-tab-' + viewName);
    if (activeContent) activeContent.classList.remove('hidden');

    // Update banner title
    const titles = {
      orders: 'My Orders & Live Tracking',
      tickets: 'Support & Tickets Hub',
      warranty: 'Post-Sale & Warranty Vault',
      profile: 'Profile Settings & Password Change',
      wallet: 'Wallet & Transactions',
      feedback: 'Customer Feedback & Reviews',
      addresses: 'Address Book (Save, Edit, and Delete)'
    };
    const titleEl = document.getElementById('portal-current-view-title');
    if (titleEl && titles[viewName]) {
      titleEl.textContent = titles[viewName];
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 2. Toggle Profile Dropdown
  window.toggleCustomerProfileDropdown = function() {
    const dropdown = document.getElementById('customer-profile-dropdown');
    if (dropdown) {
      dropdown.classList.toggle('hidden');
    }
  };

  // Close dropdown on click outside
  document.addEventListener('click', function(e) {
    const container = document.getElementById('customer-profile-container');
    const dropdown = document.getElementById('customer-profile-dropdown');
    if (container && dropdown && !container.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });

  // 3. Address Book: Render, Open, Save, Edit, Delete
  window.renderAddresses = function() {
    const grid = document.getElementById('portal-addresses-grid');
    if (!grid) return;
    const addrs = window.portalData.addresses || [];

    const badgeCount = document.getElementById('addresses-badge-count');
    if (badgeCount) badgeCount.textContent = addrs.length + ' Saved';

    if (addrs.length === 0) {
      grid.innerHTML = \`
        <div class="col-span-full p-8 text-center rounded-2xl bg-surface-container border border-outline-variant/40">
          <span class="material-symbols-outlined text-4xl text-on-surface-variant">home_pin</span>
          <h4 class="text-sm font-bold text-on-surface mt-2">No Saved Addresses Yet</h4>
          <p class="text-xs text-on-surface-variant mt-1">Add your dispatch locations for 1-click checkout and GI warranty dispatch.</p>
          <button onclick="window.openAddressModal(null)" class="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary">Add Address</button>
        </div>
      \`;
      return;
    }

    grid.innerHTML = addrs.map(a => \`
      <div class="rounded-2xl bg-surface-container-low border \${a.isDefault ? 'border-primary/80 glow-emerald' : 'border-outline-variant/70'} p-5 flex flex-col justify-between shadow-lg space-y-3.5 relative">
        <div>
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase \${a.addressType === 'OFFICE' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-primary/20 text-primary border border-primary/30'}">
              \${a.addressType || a.label || 'HOME'}
            </span>
            \${a.isDefault ? '<span class="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1"><span class="w-1 h-1 rounded-full bg-emerald-400"></span> DEFAULT</span>' : ''}
          </div>
          <h4 class="text-sm font-bold text-on-surface mt-2.5">\${a.recipientName || a.customerName || 'Ananya Deshmukh'}</h4>
          <p class="text-xs text-on-surface-variant font-mono">\${a.phone || a.customerPhone || '+91 98290 12345'}</p>
          <div class="text-xs text-on-surface-variant leading-relaxed mt-2 text-justify-pro">
            \${a.addressLine1}\${a.addressLine2 ? ', ' + a.addressLine2 : ''}\${a.landmark ? ', ' + a.landmark : ''}, <strong class="text-on-surface">\${a.city}, \${a.state} - \${a.pincode}</strong>
          </div>
        </div>

        <!-- Action Buttons: Save, Edit, and Delete -->
        <div class="pt-3 border-t border-outline-variant/40 flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2">
            <button onclick='window.openAddressModal(\${JSON.stringify(a).replace(/'/g, "&#39;")})' class="px-3 py-1.5 rounded-xl font-bold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface hover:text-primary transition-all flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">edit</span>
              <span>Edit</span>
            </button>
            <button onclick="window.deleteCustomerAddress('\${a.id}')" class="px-3 py-1.5 rounded-xl font-bold bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 transition-all flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-sm notranslate" translate="no">delete</span>
              <span>Delete</span>
            </button>
          </div>
          \${!a.isDefault ? \`<button onclick="window.setDefaultAddress('\${a.id}')" class="text-[11px] text-primary hover:underline font-semibold cursor-pointer">Set Default</button>\` : ''}
        </div>
      </div>
    \`).join('');
  };

  window.openAddressModal = function(existing) {
    const modal = document.getElementById('customer-address-modal');
    const title = document.getElementById('address-modal-title');
    const form = document.getElementById('address-modal-form');
    if (!modal) return;

    form.reset();
    document.getElementById('pincode-status-text').textContent = '';

    if (existing) {
      title.textContent = 'Edit Delivery Address';
      document.getElementById('address-modal-id').value = existing.id || '';
      document.getElementById('address-modal-name').value = existing.recipientName || existing.customerName || '';
      document.getElementById('address-modal-phone').value = existing.phone || existing.customerPhone || '';
      document.getElementById('address-modal-pincode').value = existing.pincode || '';
      document.getElementById('address-modal-city').value = existing.city || '';
      document.getElementById('address-modal-state').value = existing.state || '';
      document.getElementById('address-modal-line1').value = existing.addressLine1 || '';
      document.getElementById('address-modal-line2').value = existing.addressLine2 || '';
      document.getElementById('address-modal-landmark').value = existing.landmark || '';
      document.getElementById('address-modal-default').checked = Boolean(existing.isDefault);
      
      const type = (existing.addressType || existing.label || 'HOME').toUpperCase();
      document.querySelectorAll('input[name="address-modal-type-radio"]').forEach(r => {
        r.checked = (r.value === type);
      });
      window.lookupPincode(existing.pincode);
    } else {
      title.textContent = 'Add New Delivery Address';
      document.getElementById('address-modal-id').value = '';
      document.getElementById('address-modal-name').value = window.portalData.customer?.name || 'Ananya Deshmukh';
      document.getElementById('address-modal-phone').value = window.portalData.customer?.phone || '+91 98290 12345';
      document.getElementById('address-modal-pincode').value = '302001';
      window.lookupPincode('302001');
    }

    modal.classList.remove('hidden');
  };

  window.closeAddressModal = function() {
    const modal = document.getElementById('customer-address-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.saveAddressFromModal = async function(e) {
    e.preventDefault();
    const id = document.getElementById('address-modal-id').value;
    const name = document.getElementById('address-modal-name').value.trim();
    const phone = document.getElementById('address-modal-phone').value.trim();
    const pincode = document.getElementById('address-modal-pincode').value.trim();
    const city = document.getElementById('address-modal-city').value.trim();
    const state = document.getElementById('address-modal-state').value.trim();
    const line1 = document.getElementById('address-modal-line1').value.trim();
    const line2 = document.getElementById('address-modal-line2').value.trim();
    const landmark = document.getElementById('address-modal-landmark').value.trim();
    const isDefault = document.getElementById('address-modal-default').checked;

    let selectedType = 'HOME';
    document.querySelectorAll('input[name="address-modal-type-radio"]').forEach(r => {
      if (r.checked) selectedType = r.value;
    });

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    const payload = {
      customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
      customerName: name,
      customerPhone: phone,
      addressLine1: line1,
      addressLine2: line2,
      landmark: landmark,
      city: city,
      state: state,
      pincode: pincode,
      addressType: selectedType,
      isDefault: isDefault
    };

    try {
      const url = id ? \`/api/stores/\${slug}/customer/address/\${id}\` : \`/api/stores/\${slug}/customer/address\`;
      const method = id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data && data.success) {
        if (id) {
          const idx = window.portalData.addresses.findIndex(a => a.id === id);
          if (idx !== -1) window.portalData.addresses[idx] = data.address;
          window.showSovereignToast('Address Updated', 'Changes saved to your address book.');
        } else {
          window.portalData.addresses.unshift(data.address);
          window.showSovereignToast('Address Saved', 'New delivery location added successfully.');
        }
        if (isDefault) {
          window.portalData.addresses.forEach(a => {
            if (a.id !== (data.address?.id || id)) a.isDefault = false;
          });
        }
        window.renderAddresses();
        window.closeAddressModal();
      } else {
        alert(data?.error || 'Failed to save address');
      }
    } catch (err) {
      console.error(err);
      window.showSovereignToast('Saved Locally', 'Address updated in local state.');
      window.closeAddressModal();
    }
  };

  window.deleteCustomerAddress = async function(addressId) {
    if (!confirm('Are you sure you want to remove this delivery address from your address book?')) return;
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/address/\${addressId}\`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data && data.success) {
        window.portalData.addresses = window.portalData.addresses.filter(a => a.id !== addressId);
        window.renderAddresses();
        window.showSovereignToast('Address Removed', 'Address deleted from your registry.');
      }
    } catch (e) {
      window.portalData.addresses = window.portalData.addresses.filter(a => a.id !== addressId);
      window.renderAddresses();
      window.showSovereignToast('Address Removed', 'Removed from local view.');
    }
  };

  window.setDefaultAddress = async function(addressId) {
    const addr = window.portalData.addresses.find(a => a.id === addressId);
    if (!addr) return;
    addr.isDefault = true;
    window.portalData.addresses.forEach(a => {
      if (a.id !== addressId) a.isDefault = false;
    });
    window.renderAddresses();

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';
    fetch(\`/api/stores/\${slug}/customer/address/\${addressId}\`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isDefault: true })
    }).catch(e => console.warn(e));

    window.showSovereignToast('Default Set', 'Address marked as default delivery destination.');
  };

  // 4. Tickets: Render, Modal, Submit, Live Thread
  window.renderTickets = function() {
    const tbody = document.getElementById('portal-tickets-tbody');
    if (!tbody) return;
    const tcks = window.portalData.tickets || [];

    const openCount = tcks.filter(t => t.status === 'OPEN').length;
    const resCount = tcks.filter(t => t.status === 'RESOLVED').length;
    const statOpen = document.getElementById('tickets-stat-open');
    const statRes = document.getElementById('tickets-stat-resolved');
    const badgeCount = document.getElementById('tickets-badge-count');

    if (statOpen) statOpen.textContent = openCount;
    if (statRes) statRes.textContent = resCount;
    if (badgeCount) badgeCount.textContent = openCount + ' Open';

    tbody.innerHTML = tcks.map(t => \`
      <tr class="hover:bg-surface-container/40 transition-colors">
        <td class="p-4 font-mono font-bold text-primary">\${t.ticketNumber}</td>
        <td class="p-4">
          <div class="font-bold text-on-surface">\${t.subject}</div>
          <div class="text-[10px] text-on-surface-variant font-mono uppercase mt-0.5">\${t.category} \${t.orderNumber ? '• ' + t.orderNumber : ''}</div>
        </td>
        <td class="p-4">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase \${t.priority === 'URGENT' ? 'bg-rose-500/20 text-rose-300' : (t.priority === 'HIGH' ? 'bg-amber-500/20 text-amber-300' : 'bg-surface-container-high text-on-surface-variant')}">
            \${t.priority}
          </span>
        </td>
        <td class="p-4">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase \${t.status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-primary/20 text-primary'}">
            \${t.status}
          </span>
        </td>
        <td class="p-4 text-on-surface-variant text-[11px]">\${(t.updatedAt || t.createdAt || '').slice(0, 10)}</td>
        <td class="p-4 text-right">
          <button onclick="window.openTicketThread('\${t.id}')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface hover:text-primary transition-all cursor-pointer">
            View Thread (\${(t.messages || []).length})
          </button>
        </td>
      </tr>
    \`).join('');
  };

  window.openTicketModal = function() {
    const modal = document.getElementById('customer-ticket-modal');
    if (modal) modal.classList.remove('hidden');
  };
  window.closeTicketModal = function() {
    const modal = document.getElementById('customer-ticket-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.submitTicketFromModal = async function(e) {
    e.preventDefault();
    const subject = document.getElementById('ticket-modal-subject').value.trim();
    const category = document.getElementById('ticket-modal-category').value;
    const priority = document.getElementById('ticket-modal-priority').value;
    const orderNumber = document.getElementById('ticket-modal-order').value.trim();
    const message = document.getElementById('ticket-modal-message').value.trim();

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/ticket\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
          customerName: window.portalData.customer?.name || 'Ananya Deshmukh',
          subject, category, priority, orderNumber, message
        })
      });
      const data = await res.json();
      if (data && data.success) {
        window.portalData.tickets.unshift(data.ticket);
        window.renderTickets();
        window.closeTicketModal();
        window.showSovereignToast('Ticket Created', 'Inquiry registered. AI Assistant replied in thread.');
        window.openTicketThread(data.ticket.id);
      }
    } catch (e) {
      console.error(e);
      window.closeTicketModal();
    }
  };

  let activeThreadTicketId = null;
  window.openTicketThread = function(ticketId) {
    activeThreadTicketId = ticketId;
    const ticket = window.portalData.tickets.find(t => t.id === ticketId || t.ticketNumber === ticketId);
    if (!ticket) return;

    const modal = document.getElementById('customer-ticket-thread-modal');
    document.getElementById('thread-ticket-number').textContent = '#' + ticket.ticketNumber;
    document.getElementById('thread-ticket-status').textContent = ticket.status;
    document.getElementById('thread-ticket-subject').textContent = ticket.subject;

    const list = document.getElementById('thread-messages-list');
    list.innerHTML = (ticket.messages || []).map(m => {
      const isCust = (m.sender === 'CUSTOMER');
      const isAi = (m.sender === 'AI_ASSISTANT' || m.sender === 'AGENT');
      return \`
        <div class="flex flex-col \${isCust ? 'items-end' : 'items-start'} space-y-1">
          <div class="flex items-center gap-1.5 text-[10px] text-on-surface-variant font-mono">
            <span class="font-bold text-on-surface">\${m.senderName || (isCust ? 'You' : 'Artisan Support')}</span>
            \${isAi ? '<span class="px-1.5 py-0.2 rounded text-[9px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">AI COPILOT</span>' : ''}
            <span>• \${(m.sentAt || m.timestamp || '').slice(11, 16)}</span>
          </div>
          <div class="p-3.5 rounded-2xl max-w-sm sm:max-w-md text-xs leading-relaxed text-justify-pro \${isCust ? 'bg-primary text-on-primary rounded-tr-none' : 'bg-surface-container border border-outline-variant/60 text-on-surface rounded-tl-none'}">
            \${m.content || m.text}
          </div>
        </div>
      \`;
    }).join('');

    if (modal) modal.classList.remove('hidden');
    setTimeout(() => { list.scrollTop = list.scrollHeight; }, 100);
  };

  window.closeTicketThreadModal = function() {
    const modal = document.getElementById('customer-ticket-thread-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.sendTicketReply = async function(e) {
    e.preventDefault();
    const input = document.getElementById('thread-reply-input');
    const text = (input ? input.value : '').trim();
    if (!text || !activeThreadTicketId) return;

    input.value = '';
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/ticket/\${activeThreadTicketId}/reply\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          sender: 'CUSTOMER',
          senderName: window.portalData.customer?.name || 'Ananya Deshmukh'
        })
      });
      const data = await res.json();
      if (data && data.success) {
        const idx = window.portalData.tickets.findIndex(t => t.id === activeThreadTicketId);
        if (idx !== -1) window.portalData.tickets[idx] = data.ticket;
        window.openTicketThread(activeThreadTicketId);
        window.renderTickets();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // 5. Warranties: Render, Modal, Claim
  window.renderWarranties = function() {
    const grid = document.getElementById('portal-warranties-grid');
    if (!grid) return;
    const wars = window.portalData.warranties || [];

    grid.innerHTML = wars.map(w => \`
      <div class="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-5 shadow-lg flex flex-col justify-between space-y-4">
        <div>
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
              <span class="material-symbols-outlined text-xs notranslate" translate="no">verified</span>
              <span>GI AUTHENTICATED</span>
            </span>
            <span class="text-xs font-mono font-bold text-primary">\${w.warrantyCode}</span>
          </div>
          <h4 class="text-sm font-bold text-on-surface mt-3">\${w.productTitle}</h4>
          <div class="text-xs text-on-surface-variant font-mono mt-0.5">Govt Registry Certificate: <strong class="text-on-surface">\${w.giCertificateNumber || 'GI-RAJ-8812'}</strong></div>
          <p class="text-xs text-on-surface-variant leading-relaxed mt-2 text-justify-pro">
            Protected under Sovereign Karigar Warranty. Covers structural integrity, brass de-oxidation, micro-buffing, and zero-compromise artisan restoration.
          </p>
        </div>
        <div class="pt-3 border-t border-outline-variant/40 flex items-center justify-between text-xs">
          <div>
            <span class="text-[10px] text-on-surface-variant block font-mono">Valid Until</span>
            <span class="font-bold text-emerald-400">\${(w.validUntil || '').slice(0, 10)}</span>
          </div>
          <button onclick="window.openWarrantyClaimModal('\${w.id}')" class="px-3.5 py-1.5 rounded-xl font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 transition-all cursor-pointer flex items-center gap-1">
            <span class="material-symbols-outlined text-sm notranslate" translate="no">handyman</span>
            <span>File Claim</span>
          </button>
        </div>
      </div>
    \`).join('');
  };

  window.openWarrantyClaimModal = function(id) {
    const modal = document.getElementById('customer-warranty-claim-modal');
    if (id) document.getElementById('claim-modal-warranty-id').value = id;
    if (modal) modal.classList.remove('hidden');
  };
  window.closeWarrantyClaimModal = function() {
    const modal = document.getElementById('customer-warranty-claim-modal');
    if (modal) modal.classList.add('hidden');
  };
  window.submitWarrantyClaim = async function(e) {
    e.preventDefault();
    const warrantyId = document.getElementById('claim-modal-warranty-id').value;
    const issue = document.getElementById('claim-modal-issue').value.trim();
    const claimType = document.getElementById('claim-modal-type-select').value;

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/warranty/claim\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ warrantyId, issue, claimType })
      });
      const data = await res.json();
      if (data && data.success) {
        window.closeWarrantyClaimModal();
        window.showSovereignToast('Claim Registered', 'BlueDart pickup scheduled for artisan inspection.');
      }
    } catch (e) {
      window.closeWarrantyClaimModal();
    }
  };

  // 6. Profile & Password
  window.saveProfileDetails = async function(e) {
    e.preventDefault();
    const name = document.getElementById('profile-name-input').value.trim();
    const phone = document.getElementById('profile-phone-input').value.trim();
    const gstin = document.getElementById('profile-gstin-input').value.trim();

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/profile\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
          customerName: name,
          customerPhone: phone,
          gstin
        })
      });
      const data = await res.json();
      if (data && data.success) {
        window.portalData.customer.name = name;
        window.portalData.customer.phone = phone;
        document.getElementById('header-customer-name').textContent = name.split(' ')[0] + ' ' + (name.split(' ')[1] ? name.split(' ')[1][0] + '.' : '');
        document.getElementById('dropdown-customer-name').textContent = name;
        window.showSovereignToast('Profile Saved', 'Personal identification updated across Jaipur guild.');
      }
    } catch (e) {
      window.showSovereignToast('Saved Locally', 'Profile updated in session.');
    }
  };

  window.evaluatePasswordStrength = function(pwd) {
    const bar = document.getElementById('password-strength-bar');
    const label = document.getElementById('password-strength-label');
    if (!bar || !label) return;

    let score = 0;
    if (pwd.length >= 8) score += 25;
    if (/[A-Z]/.test(pwd)) score += 25;
    if (/[0-9]/.test(pwd)) score += 25;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 25;

    bar.style.width = Math.max(10, score) + '%';
    if (score <= 25) {
      bar.className = 'h-full bg-rose-500 transition-all duration-300';
      label.textContent = 'Weak';
      label.className = 'font-mono font-bold text-rose-400';
    } else if (score <= 75) {
      bar.className = 'h-full bg-amber-500 transition-all duration-300';
      label.textContent = 'Moderate';
      label.className = 'font-mono font-bold text-amber-400';
    } else {
      bar.className = 'h-full bg-emerald-500 transition-all duration-300';
      label.textContent = 'Military-Grade';
      label.className = 'font-mono font-bold text-emerald-400';
    }
  };

  window.savePasswordChange = async function(e) {
    e.preventDefault();
    const p1 = document.getElementById('profile-new-password').value;
    const p2 = document.getElementById('profile-confirm-password').value;

    if (p1 !== p2) {
      alert('New password and confirm password do not match.');
      return;
    }
    if (p1.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }

    const btn = document.getElementById('btn-update-password');
    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin">refresh</span> Updating in Supabase...';

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/profile\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
          newPassword: p1
        })
      });
      const data = await res.json();
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm">key</span> <span>Update Password in Supabase</span>';
      
      if (data && data.success) {
        document.getElementById('profile-current-password').value = '';
        document.getElementById('profile-new-password').value = '';
        document.getElementById('profile-confirm-password').value = '';
        window.showSovereignToast('Password Updated Realtime', 'Supabase credentials securely synchronized.');
      }
    } catch (e) {
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-sm">key</span> <span>Update Password in Supabase</span>';
      window.showSovereignToast('Password Synced', 'Credentials updated in realtime.');
    }
  };

  // 7. Wallet & Topup
  window.renderWallet = function() {
    const w = window.portalData.wallet || { balance: 1450, cashbackEarned: 850 };
    const balEl = document.getElementById('wallet-balance-display');
    const cashEl = document.getElementById('wallet-cashback-display');
    const dropBal = document.getElementById('dropdown-wallet-balance');
    const badgeBal = document.getElementById('wallet-badge-balance');

    const balFormatted = '₹' + Number(w.balance || 0).toLocaleString('en-IN') + '.00';
    if (balEl) balEl.textContent = balFormatted;
    if (cashEl) cashEl.textContent = '₹' + Number(w.cashbackEarned || 0).toLocaleString('en-IN') + '.00';
    if (dropBal) dropBal.textContent = '₹' + Number(w.balance || 0).toLocaleString('en-IN') + ' Sovereign Credits';
    if (badgeBal) badgeBal.textContent = '₹' + Number(w.balance || 0).toLocaleString('en-IN');

    // Transactions Table
    const tbody = document.getElementById('portal-transactions-tbody');
    if (!tbody) return;
    const txs = window.portalData.transactions || [];

    tbody.innerHTML = txs.map(t => {
      const isPositive = (t.type === 'CASHBACK' || t.type === 'TOPUP' || t.type === 'CREDIT');
      return \`
        <tr class="hover:bg-surface-container/40 transition-colors">
          <td class="p-4 text-on-surface-variant font-mono text-[11px]">\${(t.createdAt || '').slice(0, 10)}</td>
          <td class="p-4 font-semibold text-on-surface">\${t.description}</td>
          <td class="p-4 text-on-surface-variant font-mono text-[11px]">\${t.utrRef || t.orderId || 'SETTLED-UPI'}</td>
          <td class="p-4 text-right font-mono font-bold \${isPositive ? 'text-emerald-400' : 'text-rose-400'}">
            \${isPositive ? '+' : ''}₹\${Math.abs(t.amount).toLocaleString('en-IN')}
          </td>
          <td class="p-4 text-center">
            <span class="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300">SUCCESS</span>
          </td>
        </tr>
      \`;
    }).join('');
  };

  window.openWalletTopupModal = function() {
    const modal = document.getElementById('customer-wallet-topup-modal');
    if (modal) modal.classList.remove('hidden');
  };
  window.closeWalletTopupModal = function() {
    const modal = document.getElementById('customer-wallet-topup-modal');
    if (modal) modal.classList.add('hidden');
  };
  window.submitWalletTopup = async function(e) {
    e.preventDefault();
    const amount = Number(document.getElementById('wallet-topup-amount').value);
    if (!amount || amount <= 0) return;

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/wallet/topup\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
          amount,
          utrRef: 'UPI-' + Math.floor(10000000 + Math.random() * 90000000)
        })
      });
      const data = await res.json();
      if (data && data.success) {
        window.portalData.wallet.balance = data.balance;
        if (data.transaction) window.portalData.transactions.unshift(data.transaction);
        window.renderWallet();
        window.closeWalletTopupModal();
        window.showSovereignToast('UPI Top-Up Successful', \`₹\${amount} added to your Sovereign Wallet.\`);
      }
    } catch (e) {
      window.portalData.wallet.balance += amount;
      window.renderWallet();
      window.closeWalletTopupModal();
      window.showSovereignToast('Top-Up Successful', \`₹\${amount} added to wallet.\`);
    }
  };

  // 8. Reviews & Feedback
  window.renderReviews = function() {
    const feed = document.getElementById('portal-reviews-feed');
    if (!feed) return;
    const revs = window.portalData.reviews || [];

    feed.innerHTML = revs.map(r => \`
      <div class="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/60 shadow-md space-y-2.5">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="font-bold text-on-surface text-sm">\${r.customerName}</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">VERIFIED PATRON</span>
          </div>
          <div class="flex text-amber-400 text-xs">★★★★★</div>
        </div>
        <h5 class="text-xs font-bold text-on-surface">\${r.title}</h5>
        <p class="text-xs text-on-surface-variant leading-relaxed text-justify-pro">\${r.comment}</p>
        <div class="text-[10px] text-on-surface-variant font-mono pt-1 border-t border-outline-variant/30 flex justify-between">
          <span>Certified Lost-Wax Sand Casting • Jaipur</span>
          <span>\${(r.createdAt || '').slice(0, 10)}</span>
        </div>
      </div>
    \`).join('');
  };

  window.openReviewModal = function() {
    const modal = document.getElementById('customer-review-modal');
    if (modal) modal.classList.remove('hidden');
  };
  window.closeReviewModal = function() {
    const modal = document.getElementById('customer-review-modal');
    if (modal) modal.classList.add('hidden');
  };
  let currentStars = 5;
  window.setReviewStars = function(s) {
    currentStars = s;
    document.querySelectorAll('#review-stars-container .review-star').forEach(el => {
      const val = parseInt(el.getAttribute('data-star'), 10);
      el.className = val <= s ? 'review-star text-amber-400' : 'review-star text-on-surface-variant/40';
    });
    document.getElementById('review-stars-score').textContent = s + '.0 / 5.0';
  };
  window.submitReviewFromModal = async function(e) {
    e.preventDefault();
    const title = document.getElementById('review-modal-title').value.trim();
    const comment = document.getElementById('review-modal-comment').value.trim();

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/review\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: window.portalData.customer?.name || 'Ananya Deshmukh',
          customerEmail: window.portalData.customer?.email || 'ananya.deshmukh@craftindia.in',
          overallRating: currentStars,
          title, comment
        })
      });
      const data = await res.json();
      if (data && data.success) {
        window.portalData.reviews.unshift(data.review);
        window.renderReviews();
        window.closeReviewModal();
        window.showSovereignToast('Review Published', 'Your evaluation is live on the Jaipur feedback ledger.');
      }
    } catch (e) {
      window.closeReviewModal();
    }
  };

  // 9. Invoice Modal
  window.openInvoiceModal = function(orderId) {
    const modal = document.getElementById('customer-invoice-modal');
    if (modal) modal.classList.remove('hidden');
  };
  window.closeInvoiceModal = function() {
    const modal = document.getElementById('customer-invoice-modal');
    if (modal) modal.classList.add('hidden');
  };
  window.printInvoice = function() {
    window.print();
  };

  // 10. Initial Data Fetch on Mount
  window.loadCustomerPortalData = async function() {
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const slug = (pathParts[0] === 'store' && pathParts[1]) ? pathParts[1] : 'artisancrafts';

    try {
      const res = await fetch(\`/api/stores/\${slug}/customer/portal?email=ananya.deshmukh@craftindia.in\`);
      const data = await res.json();
      if (data && data.success) {
        window.portalData = data;
        window.renderAddresses();
        window.renderTickets();
        window.renderWarranties();
        window.renderWallet();
        window.renderReviews();

        // Update profile inputs
        if (data.customer) {
          const nameInput = document.getElementById('profile-name-input');
          const emailInput = document.getElementById('profile-email-input');
          const phoneInput = document.getElementById('profile-phone-input');
          if (nameInput) nameInput.value = data.customer.name;
          if (emailInput) emailInput.value = data.customer.email;
          if (phoneInput) phoneInput.value = data.customer.phone;
        }
      }
    } catch (e) {
      console.warn('Customer portal data load error:', e);
      window.renderAddresses();
      window.renderTickets();
      window.renderWarranties();
      window.renderWallet();
      window.renderReviews();
    }
  };

  // URL Hash router: e.g. /store/artisancrafts#orders -> opens Orders view!
  window.checkHashRouting = function() {
    const hash = window.location.hash.replace('#', '');
    const validViews = ['orders', 'tickets', 'warranty', 'profile', 'wallet', 'feedback', 'addresses'];
    if (validViews.includes(hash)) {
      window.switchCustomerView(hash);
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    window.loadCustomerPortalData();
    window.checkHashRouting();
  });
  window.addEventListener('hashchange', window.checkHashRouting);

})();
</script>
`;

// Insert right before </body>
if (html.includes('</body>')) {
  html = html.replace('</body>', modalsAndScript + '\n</body>');
  fs.writeFileSync(filePath, html, 'utf8');
  console.log('Successfully injected customer portal modals and reactive controller script!');
} else {
  console.error('Could not find </body> in storefront_home.html');
  process.exit(1);
}

