/**
 * Bootstrap 6.0 & 5.3 HTML Element & Component Catalog
 * Comprehensive semantic HTML, Bootstrap classes, custom CSS, JS behaviors, and attributes.
 * Sourced from official Bootstrap specifications (https://getbootstrap.com/docs/6.0/getting-started/install/)
 */

export interface BootstrapElementTemplate {
  id: string;
  name: string;
  category: 'typography' | 'buttons' | 'forms' | 'navigation' | 'cards' | 'feedback' | 'layout' | 'tables';
  description: string;
  icon: string; // Material symbol icon name
  tags: string[];
  htmlMarkup: string;
  bootstrapClasses: string;
  defaultStyles: Record<string, string>;
  defaultJs: string;
  customAttributes: Record<string, string>;
}

export const BOOTSTRAP_CATEGORIES = [
  { id: 'all', label: 'All Elements', icon: 'grid_view' },
  { id: 'typography', label: 'Typography', icon: 'format_size' },
  { id: 'buttons', label: 'Buttons', icon: 'smart_button' },
  { id: 'forms', label: 'Forms & Inputs', icon: 'edit_calendar' },
  { id: 'navigation', label: 'Navigation', icon: 'menu_open' },
  { id: 'cards', label: 'Cards & Layout', icon: 'dashboard' },
  { id: 'layout', label: 'Layout & Grids', icon: 'view_quilt' },
  { id: 'feedback', label: 'Modals & Alerts', icon: 'notifications_active' },
  { id: 'tables', label: 'Tables & Lists', icon: 'table_chart' },
  { id: 'custom', label: 'Custom Saved', icon: 'bookmark' },
] as const;

export const BOOTSTRAP_CATALOG: BootstrapElementTemplate[] = [
  // =========================================================================
  // 1. TYPOGRAPHY & BADGES
  // =========================================================================
  {
    id: 'bs-display-headings',
    name: 'Display Hero Heading',
    category: 'typography',
    description: 'High-impact display title with subtle gradient accent and responsive scaling.',
    icon: 'format_size',
    tags: ['heading', 'title', 'display', 'h1', 'typography'],
    htmlMarkup: `<div class="py-3">
  <h1 class="display-4 fw-bold text-body-emphasis tracking-tight mb-2">
    Timeless Heritage, Masterfully Crafted
  </h1>
  <p class="lead text-body-secondary fs-5 mb-0">
    Discover authentic handloom silks, sand-cast brassware, and GI-certified artisanal masterworks.
  </p>
</div>`,
    bootstrapClasses: 'py-3',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {
      role: 'banner',
    },
  },
  {
    id: 'bs-lead-paragraph',
    name: 'Lead Article Paragraph',
    category: 'typography',
    description: 'Standout introductory paragraph with enhanced line-height and subdued tone.',
    icon: 'format_align_left',
    tags: ['lead', 'paragraph', 'text', 'typography', 'content'],
    htmlMarkup: `<p class="lead text-body-secondary border-start border-3 border-emerald-500 ps-3 py-1 fs-5 my-3">
  Each heirloom piece is cast, engraved, and polished entirely by hand in historical craft guilds across India. Every contour preserves centuries of lineage knowledge.
</p>`,
    bootstrapClasses: 'lead text-body-secondary border-start border-3 ps-3 py-1 fs-5 my-3',
    defaultStyles: {
      margin: '12px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-blockquote-artisan',
    name: 'Blockquote with Citation',
    category: 'typography',
    description: 'Artisanal quote card with quotation marks, guild citation, and border accent.',
    icon: 'format_quote',
    tags: ['quote', 'blockquote', 'testimonial', 'citation'],
    htmlMarkup: `<figure class="p-4 rounded-3 border bg-body-tertiary shadow-sm my-3">
  <blockquote class="blockquote mb-2">
    <p class="fs-5 fst-italic text-body-emphasis">
      "True craftsmanship cannot be hurried. The brass must speak to the flame, and the chisel must honor the metal's grain."
    </p>
  </blockquote>
  <figcaption class="blockquote-footer mb-0 text-body-secondary">
    Master Craftsman R. Sharma in <cite title="Moradabad Guild Archives">Moradabad Sand-Cast Metal Guild</cite>
  </figcaption>
</figure>`,
    bootstrapClasses: 'p-4 rounded-3 border bg-body-tertiary shadow-sm my-3',
    defaultStyles: {
      margin: '16px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-badge-pills',
    name: 'Status Badges & GI Tags',
    category: 'typography',
    description: 'Collection of vibrant rounded pill badges indicating GI origin, stock, and craft authenticity.',
    icon: 'verified',
    tags: ['badge', 'pill', 'tag', 'status', 'gi'],
    htmlMarkup: `<div class="d-flex flex-wrap gap-2 align-items-center my-2">
  <span class="badge rounded-pill text-bg-success px-3 py-2 fw-semibold">
    <span class="d-inline-flex align-items-center gap-1">
      <span class="material-symbols-outlined fs-6" translate="no">verified</span>
      <span>GI Certified Origin</span>
    </span>
  </span>
  <span class="badge rounded-pill text-bg-warning px-3 py-2 fw-semibold">
    <span class="d-inline-flex align-items-center gap-1">
      <span class="material-symbols-outlined fs-6" translate="no">bolt</span>
      <span>Limited Edition</span>
    </span>
  </span>
  <span class="badge rounded-pill text-bg-info px-3 py-2 fw-semibold">
    <span class="d-inline-flex align-items-center gap-1">
      <span class="material-symbols-outlined fs-6" translate="no">local_shipping</span>
      <span>Insured Express</span>
    </span>
  </span>
  <span class="badge rounded-pill text-bg-secondary px-3 py-2 fw-normal">
    100% Handloom
  </span>
</div>`,
    bootstrapClasses: 'd-flex flex-wrap gap-2 align-items-center my-2',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-kbd-shortcuts',
    name: 'Keyboard Shortcut Tags',
    category: 'typography',
    description: 'Styled keyboard key tags (<kbd>) indicating power user shortcuts and hotkeys.',
    icon: 'keyboard',
    tags: ['kbd', 'keyboard', 'hotkey', 'shortcut'],
    htmlMarkup: `<div class="d-flex flex-wrap align-items-center gap-2 text-body-secondary small my-2">
  <span>Quick actions:</span>
  <span><kbd class="bg-body-secondary text-body border px-1.5 py-0.5 rounded shadow-sm">Ctrl</kbd> + <kbd class="bg-body-secondary text-body border px-1.5 py-0.5 rounded shadow-sm">K</kbd> to Search</span>
  <span>•</span>
  <span><kbd class="bg-body-secondary text-body border px-1.5 py-0.5 rounded shadow-sm">Esc</kbd> to Close</span>
</div>`,
    bootstrapClasses: 'd-flex flex-wrap align-items-center gap-2 text-body-secondary small my-2',
    defaultStyles: {},
    defaultJs: ``,
    customAttributes: {},
  },

  // =========================================================================
  // 2. BUTTONS & GROUPS
  // =========================================================================
  {
    id: 'bs-btn-primary',
    name: 'Primary Action Button',
    category: 'buttons',
    description: 'High-contrast theme primary button with smooth hover transition and focus ring.',
    icon: 'smart_button',
    tags: ['button', 'primary', 'cta', 'action'],
    htmlMarkup: `<button type="button" class="btn btn-primary px-4 py-2 fw-semibold shadow-sm rounded-3">
  <span class="d-inline-flex align-items-center gap-2">
    <span>Primary Action</span>
    <span class="material-symbols-outlined fs-6" translate="no">arrow_forward</span>
  </span>
</button>`,
    bootstrapClasses: 'btn btn-primary px-4 py-2 fw-semibold shadow-sm rounded-3',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: `// Button click handler
document.addEventListener('click', function(e) {
  if (e.target.closest('.btn-primary')) {
    console.log('Bootstrap Primary Button clicked!');
  }
});`,
    customAttributes: {
      role: 'button',
      'aria-label': 'Primary Action Button',
    },
  },
  {
    id: 'bs-btn-outline-pill',
    name: 'Outline Pill Button',
    category: 'buttons',
    description: 'Modern rounded-pill button with delicate border and hover fill animation.',
    icon: 'crop_free',
    tags: ['button', 'outline', 'pill', 'secondary'],
    htmlMarkup: `<button type="button" class="btn btn-outline-success rounded-pill px-4 py-2 fw-medium">
  <span class="d-inline-flex align-items-center gap-2">
    <span class="material-symbols-outlined fs-6" translate="no">eco</span>
    <span>SellerHub Crafted</span>
  </span>
</button>`,
    bootstrapClasses: 'btn btn-outline-success rounded-pill px-4 py-2 fw-medium',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {
      role: 'button',
    },
  },
  {
    id: 'bs-btn-group',
    name: 'Segmented Button Group',
    category: 'buttons',
    description: 'Segmented toggle button group for filtering, options, and view switching.',
    icon: 'view_week',
    tags: ['button group', 'toggle', 'segmented', 'filter'],
    htmlMarkup: `<div class="btn-group shadow-sm" role="group" aria-label="Segmented Action Options">
  <button type="button" class="btn btn-outline-primary active">Monthly</button>
  <button type="button" class="btn btn-outline-primary">Quarterly</button>
  <button type="button" class="btn btn-outline-primary">Annual (Save 20%)</button>
</div>`,
    bootstrapClasses: 'btn-group shadow-sm',
    defaultStyles: {
      margin: '12px 0px',
    },
    defaultJs: `// Toggle active state in button group
document.addEventListener('click', function(e) {
  const btn = e.target.closest('.btn-group button');
  if (btn) {
    const parent = btn.closest('.btn-group');
    parent.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
});`,
    customAttributes: {
      role: 'group',
    },
  },
  {
    id: 'bs-split-dropdown',
    name: 'Split Dropdown Button',
    category: 'buttons',
    description: 'Dual-action split button with instant primary action and dropdown secondary menu.',
    icon: 'arrow_drop_down_circle',
    tags: ['button', 'split', 'dropdown', 'action'],
    htmlMarkup: `<div class="btn-group">
  <button type="button" class="btn btn-danger px-3 py-2 fw-semibold">Quick Order</button>
  <button type="button" class="btn btn-danger dropdown-toggle dropdown-toggle-split px-2" data-bs-toggle="dropdown" aria-expanded="false">
    <span class="visually-hidden">Toggle Dropdown</span>
  </button>
  <ul class="dropdown-menu dropdown-menu-end shadow-lg border">
    <li><a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#"><span class="material-symbols-outlined fs-6">shopping_bag</span> Order 1-Click Buy</a></li>
    <li><a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#"><span class="material-symbols-outlined fs-6">favorite</span> Save to Wishlist</a></li>
    <li><hr class="dropdown-divider"></li>
    <li><a class="dropdown-item d-flex align-items-center gap-2 py-2 text-danger" href="#"><span class="material-symbols-outlined fs-6">share</span> Share Product Link</a></li>
  </ul>
</div>`,
    bootstrapClasses: 'btn-group',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-icon-button',
    name: 'Floating Circular Icon Button',
    category: 'buttons',
    description: 'Circular icon action button with ripple hover effect and tooltip integration.',
    icon: 'radio_button_checked',
    tags: ['button', 'icon', 'circle', 'floating', 'action'],
    htmlMarkup: `<div class="d-inline-flex gap-2">
  <button type="button" class="btn btn-primary rounded-circle p-2 d-inline-flex align-items-center justify-center shadow-sm" style="width: 42px; height: 42px;" title="Favorite">
    <span class="material-symbols-outlined fs-5" translate="no">favorite</span>
  </button>
  <button type="button" class="btn btn-outline-secondary rounded-circle p-2 d-inline-flex align-items-center justify-center shadow-sm" style="width: 42px; height: 42px;" title="Share">
    <span class="material-symbols-outlined fs-5" translate="no">share</span>
  </button>
  <button type="button" class="btn btn-success rounded-circle p-2 d-inline-flex align-items-center justify-center shadow-sm" style="width: 42px; height: 42px;" title="Support">
    <span class="material-symbols-outlined fs-5" translate="no">support_agent</span>
  </button>
</div>`,
    bootstrapClasses: 'd-inline-flex gap-2',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },

  // =========================================================================
  // 3. FORMS & INPUTS
  // =========================================================================
  {
    id: 'bs-floating-input',
    name: 'Floating Label Text Input',
    category: 'forms',
    description: 'Clean modern floating label input field with focus animation and validation support.',
    icon: 'text_fields',
    tags: ['form', 'input', 'floating label', 'text'],
    htmlMarkup: `<div class="form-floating mb-3">
  <input type="text" class="form-control rounded-3" id="floatingInputSample" placeholder="Recipient Full Name" value="SellerHub Patron">
  <label for="floatingInputSample">Recipient Full Name</label>
</div>`,
    bootstrapClasses: 'form-floating mb-3',
    defaultStyles: {
      maxWidth: '460px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-input-group-addon',
    name: 'Currency & Add-on Input Group',
    category: 'forms',
    description: 'Input group with currency symbol prepend addon and apply coupon button append.',
    icon: 'currency_rupee',
    tags: ['form', 'input group', 'currency', 'addon', 'promo'],
    htmlMarkup: `<div class="input-group shadow-sm mb-3">
  <span class="input-group-text bg-body-tertiary fw-semibold">₹</span>
  <input type="number" class="form-control" placeholder="Target Offer Price" aria-label="Amount in INR">
  <button class="btn btn-outline-success fw-semibold" type="button">Apply Bid</button>
</div>`,
    bootstrapClasses: 'input-group shadow-sm mb-3',
    defaultStyles: {
      maxWidth: '460px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-custom-select',
    name: 'Floating Select Dropdown',
    category: 'forms',
    description: 'Custom floating dropdown select menu with state and artisan guild categories.',
    icon: 'arrow_drop_down',
    tags: ['form', 'select', 'dropdown', 'category'],
    htmlMarkup: `<div class="form-floating mb-3">
  <select class="form-select rounded-3" id="floatingSelectSample" aria-label="Select Artisan Guild">
    <option selected>Select GI Provenance Region...</option>
    <option value="1">Moradabad (Sand-Cast Brassware)</option>
    <option value="2">Varanasi (Banarasi Pure Silk Handloom)</option>
    <option value="3">Jaipur (Blue Quartz Pottery)</option>
    <option value="4">Kashmir (Carved Walnut Woodwork)</option>
  </select>
  <label for="floatingSelectSample">Provenance Region & Guild</label>
</div>`,
    bootstrapClasses: 'form-floating mb-3',
    defaultStyles: {
      maxWidth: '460px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-switches-radios',
    name: 'Toggle Switches & Checkboxes',
    category: 'forms',
    description: 'Smooth toggle switches and custom radio buttons with helper text.',
    icon: 'toggle_on',
    tags: ['form', 'switch', 'checkbox', 'radio', 'toggle'],
    htmlMarkup: `<div class="p-3 border rounded-3 bg-body shadow-sm space-y-3 mb-3">
  <div class="form-check form-switch mb-2">
    <input class="form-check-input" type="checkbox" role="switch" id="bsSwitchGI" checked>
    <label class="form-check-label fw-semibold" for="bsSwitchGI">Insured Transit Protection (+₹250)</label>
    <div class="form-text">Guarantees zero-risk coverage against breakage or transit damage.</div>
  </div>
  <div class="form-check">
    <input class="form-check-input" type="checkbox" id="bsCheckSeal" checked>
    <label class="form-check-label" for="bsCheckSeal">Include Wax-Sealed GI Authenticity Certificate</label>
  </div>
</div>`,
    bootstrapClasses: 'p-3 border rounded-3 bg-body shadow-sm mb-3',
    defaultStyles: {
      maxWidth: '520px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-range-slider',
    name: 'Range Price Slider with Value Display',
    category: 'forms',
    description: 'Custom range track slider with realtime bubble indicator for price filtering.',
    icon: 'tune',
    tags: ['form', 'range', 'slider', 'price', 'filter'],
    htmlMarkup: `<div class="p-3 border rounded-3 bg-body-tertiary shadow-sm mb-3" style="max-width: 480px;">
  <div class="d-flex justify-content-between align-items-center mb-1">
    <label for="bsPriceRange" class="form-label fw-semibold mb-0">Max Budget Filter</label>
    <span class="badge bg-primary fs-6 font-monospace" id="bsPriceDisplay">₹25,000</span>
  </div>
  <input type="range" class="form-range" min="1000" max="100000" step="500" value="25000" id="bsPriceRange">
  <div class="d-flex justify-content-between text-body-secondary small">
    <span>₹1,000</span>
    <span>₹50,000</span>
    <span>₹1,00,000</span>
  </div>
</div>`,
    bootstrapClasses: 'p-3 border rounded-3 bg-body-tertiary shadow-sm mb-3',
    defaultStyles: {
      maxWidth: '480px',
      margin: '8px 0px',
    },
    defaultJs: `// Update range display live
const rangeInput = document.getElementById('bsPriceRange');
const displayVal = document.getElementById('bsPriceDisplay');
if (rangeInput && displayVal) {
  rangeInput.addEventListener('input', function(e) {
    displayVal.textContent = '₹' + Number(e.target.value).toLocaleString('en-IN');
  });
}`,
    customAttributes: {},
  },
  {
    id: 'bs-file-upload',
    name: 'File Upload & Dropzone Area',
    category: 'forms',
    description: 'Styled file input dropzone with helper badge and accepted format constraints.',
    icon: 'upload_file',
    tags: ['form', 'file', 'upload', 'attachment', 'dropzone'],
    htmlMarkup: `<div class="mb-3" style="max-width: 480px;">
  <label for="bsFormFile" class="form-label fw-semibold">Upload Custom Engraving / Artwork Spec</label>
  <input class="form-control" type="file" id="bsFormFile" accept=".png,.jpg,.jpeg,.pdf,.svg">
  <div class="form-text text-body-secondary small mt-1">Accepts PNG, JPG, PDF or SVG (Max 15MB). We verify blueprint dimensions before casting.</div>
</div>`,
    bootstrapClasses: 'mb-3',
    defaultStyles: {
      maxWidth: '480px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-textarea-comment',
    name: 'Floating Label Textarea',
    category: 'forms',
    description: 'Floating label multi-line textarea with character counter and focus styling.',
    icon: 'subject',
    tags: ['form', 'textarea', 'comment', 'message', 'notes'],
    htmlMarkup: `<div class="form-floating mb-3" style="max-width: 520px;">
  <textarea class="form-control rounded-3" placeholder="Leave your bespoke requirements here" id="bsFloatingTextarea" style="height: 120px;"></textarea>
  <label for="bsFloatingTextarea">Bespoke Inscriptions & Order Notes</label>
</div>`,
    bootstrapClasses: 'form-floating mb-3',
    defaultStyles: {
      maxWidth: '520px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-validated-form',
    name: 'Complete Validated Contact Form',
    category: 'forms',
    description: 'Production-ready form with Bootstrap validation feedback, submit spinner, and reset.',
    icon: 'assignment_turned_in',
    tags: ['form', 'validation', 'contact', 'feedback'],
    htmlMarkup: `<form class="p-4 border rounded-4 bg-body shadow-sm needs-validation" novalidate style="max-width: 540px;">
  <h5 class="fw-bold mb-3 text-body-emphasis">Artisan Guild Commission Request</h5>
  <div class="mb-3">
    <label for="valName" class="form-label fw-semibold">Patron Full Name</label>
    <input type="text" class="form-control" id="valName" placeholder="e.g. Vikramaditya Rao" required>
    <div class="invalid-feedback">Please provide your name so the artisan guild may address you.</div>
  </div>
  <div class="mb-3">
    <label for="valEmail" class="form-label fw-semibold">Email Address</label>
    <input type="email" class="form-control" id="valEmail" placeholder="patron@royalcrafts.org" required>
    <div class="invalid-feedback">A valid email is required for dispatch certificates.</div>
  </div>
  <div class="mb-3">
    <label for="valPhone" class="form-label fw-semibold">Phone (SMS / WhatsApp)</label>
    <input type="tel" class="form-control" id="valPhone" placeholder="+91 98765 43210" required>
    <div class="invalid-feedback">Phone number required for delivery coordination.</div>
  </div>
  <div class="form-check mb-3">
    <input class="form-check-input" type="checkbox" value="" id="valTerms" required>
    <label class="form-check-label small" for="valTerms">
      I agree to the GI Guild Commission standards and terms.
    </label>
    <div class="invalid-feedback">You must accept the terms before submitting.</div>
  </div>
  <button class="btn btn-primary w-100 py-2 fw-bold rounded-3 shadow-sm" type="submit">
    Submit Bespoke Inquiry →
  </button>
</form>`,
    bootstrapClasses: 'p-4 border rounded-4 bg-body shadow-sm needs-validation',
    defaultStyles: {
      maxWidth: '540px',
      margin: '16px auto',
    },
    defaultJs: `// Example starter JavaScript for disabling form submissions if there are invalid fields
(function () {
  'use strict';
  const forms = document.querySelectorAll('.needs-validation');
  Array.from(forms).forEach(function (form) {
    form.addEventListener('submit', function (event) {
      if (!form.checkValidity()) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        event.preventDefault();
        alert('Thank you! Your commission request has been recorded.');
      }
      form.classList.add('was-validated');
    }, false);
  });
})();`,
    customAttributes: {},
  },

  // =========================================================================
  // 4. NAVIGATION & MENUS
  // =========================================================================
  {
    id: 'bs-navbar-responsive',
    name: 'Responsive Brand Navbar',
    category: 'navigation',
    description: 'Header navbar with brand emblem, nav links, dropdown, and responsive mobile burger button.',
    icon: 'menu',
    tags: ['navbar', 'header', 'navigation', 'menu', 'responsive'],
    htmlMarkup: `<nav class="navbar navbar-expand-lg bg-body-tertiary border-bottom shadow-xs py-2">
  <div class="container-fluid">
    <a class="navbar-brand fw-bold text-primary d-flex align-items-center gap-2" href="#">
      <span class="material-symbols-outlined fs-4 text-warning" translate="no">stars</span>
      <span>Heritage SellerHub</span>
    </a>
    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#bsNavbarContent" aria-controls="bsNavbarContent" aria-expanded="false" aria-label="Toggle navigation">
      <span class="navbar-toggler-icon"></span>
    </button>
    <div class="collapse navbar-collapse" id="bsNavbarContent">
      <ul class="navbar-nav me-auto mb-2 mb-lg-0 fw-medium">
        <li class="nav-item">
          <a class="nav-link active" aria-current="page" href="#">Home</a>
        </li>
        <li class="nav-item">
          <a class="nav-link" href="#">Atelier Collections</a>
        </li>
        <li class="nav-item dropdown">
          <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">
            Guild Regions
          </a>
          <ul class="dropdown-menu shadow border">
            <li><a class="dropdown-item" href="#">Moradabad Brassware</a></li>
            <li><a class="dropdown-item" href="#">Banarasi Silk Weaves</a></li>
            <li><a class="dropdown-item" href="#">Jaipur Quartz Pottery</a></li>
            <li><hr class="dropdown-divider"></li>
            <li><a class="dropdown-item" href="#">All GI Certified Centers</a></li>
          </ul>
        </li>
      </ul>
      <div class="d-flex align-items-center gap-2">
        <a href="#cart" class="btn btn-outline-primary d-flex align-items-center gap-1 rounded-pill px-3">
          <span class="material-symbols-outlined fs-6" translate="no">shopping_bag</span>
          <span>Bag (3)</span>
        </a>
      </div>
    </div>
  </div>
</nav>`,
    bootstrapClasses: 'navbar navbar-expand-lg bg-body-tertiary border-bottom shadow-xs py-2',
    defaultStyles: {
      width: '100%',
    },
    defaultJs: ``,
    customAttributes: {
      role: 'navigation',
    },
  },
  {
    id: 'bs-nav-tabs',
    name: 'Tabbed Content Navigation',
    category: 'navigation',
    description: 'Clean horizontal tabs interface for toggling overview, specifications, and artisan reviews.',
    icon: 'tab',
    tags: ['tabs', 'navigation', 'pills', 'switch'],
    htmlMarkup: `<div class="my-3">
  <ul class="nav nav-tabs fw-semibold" id="bsProductTabs" role="tablist">
    <li class="nav-item" role="presentation">
      <button class="nav-link active" id="overview-tab" data-bs-toggle="tab" data-bs-target="#overview-pane" type="button" role="tab" aria-selected="true">Craft Story</button>
    </li>
    <li class="nav-item" role="presentation">
      <button class="nav-link" id="specs-tab" data-bs-toggle="tab" data-bs-target="#specs-pane" type="button" role="tab" aria-selected="false">Specifications</button>
    </li>
    <li class="nav-item" role="presentation">
      <button class="nav-link" id="care-tab" data-bs-toggle="tab" data-bs-target="#care-pane" type="button" role="tab" aria-selected="false">Care & Longevity</button>
    </li>
  </ul>
  <div class="tab-content p-4 border border-top-0 rounded-bottom-3 bg-body" id="bsProductTabsContent">
    <div class="tab-pane fade show active" id="overview-pane" role="tabpanel">
      <h6 class="fw-bold mb-2">Ancestral Lost-Wax Sand Casting</h6>
      <p class="text-body-secondary small mb-0">Cast in Moradabad using ancient copper alloy formulas with virgin brass, hand-sculpted in terracotta molds destroyed after each individual pour.</p>
    </div>
    <div class="tab-pane fade" id="specs-pane" role="tabpanel">
      <h6 class="fw-bold mb-2">Technical Specifications</h6>
      <p class="text-body-secondary small mb-0">Weight: 4.85 kg • Diameter: 14 inches • Composition: 78% Pure Copper, 22% Zinc • Finish: Imperial Antique Patina.</p>
    </div>
    <div class="tab-pane fade" id="care-pane" role="tabpanel">
      <h6 class="fw-bold mb-2">Preservation Guidelines</h6>
      <p class="text-body-secondary small mb-0">Wipe with a soft cotton cloth. Use pitambari powder once a year to restore the warm temple glow if preferred.</p>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-3',
    defaultStyles: {
      maxWidth: '720px',
      margin: '16px 0px',
    },
    defaultJs: `// Simple vanilla fallback tab switcher in case bootstrap.js isn't pre-loaded
document.addEventListener('click', function(e) {
  const tabBtn = e.target.closest('#bsProductTabs .nav-link');
  if (tabBtn) {
    const parent = tabBtn.closest('ul');
    parent.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
    tabBtn.classList.add('active');
    
    const targetSelector = tabBtn.getAttribute('data-bs-target');
    if (targetSelector) {
      const container = parent.parentElement.querySelector('.tab-content');
      container.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('show', 'active'));
      const activePane = container.querySelector(targetSelector);
      if (activePane) activePane.classList.add('show', 'active');
    }
  }
});`,
    customAttributes: {},
  },
  {
    id: 'bs-breadcrumb',
    name: 'Breadcrumb Navigation Trail',
    category: 'navigation',
    description: 'Clean schema-friendly breadcrumb trail showing current page hierarchy.',
    icon: 'linear_scale',
    tags: ['breadcrumb', 'navigation', 'hierarchy', 'trail'],
    htmlMarkup: `<nav aria-label="breadcrumb" class="my-2">
  <ol class="breadcrumb mb-0 py-2 px-3 rounded-3 bg-body-tertiary border">
    <li class="breadcrumb-item"><a href="#" class="text-decoration-none text-primary">Home</a></li>
    <li class="breadcrumb-item"><a href="#" class="text-decoration-none text-primary">Atelier Collections</a></li>
    <li class="breadcrumb-item"><a href="#" class="text-decoration-none text-primary">Moradabad Brass</a></li>
    <li class="breadcrumb-item active text-body-secondary" aria-current="page">Royal Urli with Peacock Finial</li>
  </ol>
</nav>`,
    bootstrapClasses: 'my-2',
    defaultStyles: {},
    defaultJs: ``,
    customAttributes: {
      'aria-label': 'breadcrumb',
    },
  },
  {
    id: 'bs-pagination',
    name: 'Interactive Pagination Controls',
    category: 'navigation',
    description: 'Catalog pagination with previous, page number indicators, and next buttons.',
    icon: 'more_horiz',
    tags: ['pagination', 'pager', 'navigation', 'catalog'],
    htmlMarkup: `<nav aria-label="Page navigation" class="my-3">
  <ul class="pagination pagination-sm justify-content-center mb-0">
    <li class="page-item disabled">
      <a class="page-link" href="#" tabindex="-1" aria-disabled="true">Previous</a>
    </li>
    <li class="page-item active" aria-current="page"><a class="page-link" href="#">1</a></li>
    <li class="page-item"><a class="page-link" href="#">2</a></li>
    <li class="page-item"><a class="page-link" href="#">3</a></li>
    <li class="page-item"><a class="page-link" href="#">...</a></li>
    <li class="page-item"><a class="page-link" href="#">8</a></li>
    <li class="page-item">
      <a class="page-link" href="#">Next</a>
    </li>
  </ul>
</nav>`,
    bootstrapClasses: 'my-3',
    defaultStyles: {
      margin: '16px auto',
    },
    defaultJs: ``,
    customAttributes: {
      'aria-label': 'Catalog pagination',
    },
  },
  {
    id: 'bs-offcanvas',
    name: 'Offcanvas Sliding Drawer',
    category: 'navigation',
    description: 'Sliding right-hand or left-hand drawer for shopping bag, filters, or mobile navigation.',
    icon: 'dock',
    tags: ['offcanvas', 'drawer', 'sidebar', 'panel', 'bag'],
    htmlMarkup: `<div class="my-2">
  <button class="btn btn-outline-primary d-inline-flex align-items-center gap-2" type="button" data-bs-toggle="offcanvas" data-bs-target="#bsOffcanvasRight">
    <span class="material-symbols-outlined fs-6" translate="no">tune</span>
    <span>Open Filter Drawer</span>
  </button>

  <div class="offcanvas offcanvas-end shadow-lg" tabindex="-1" id="bsOffcanvasRight" aria-labelledby="bsOffcanvasRightLabel">
    <div class="offcanvas-header border-bottom">
      <h5 class="offcanvas-title fw-bold" id="bsOffcanvasRightLabel">Artisan Filters</h5>
      <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
    </div>
    <div class="offcanvas-body">
      <div class="mb-3">
        <label class="form-label fw-semibold">GI Craft Guilds</label>
        <div class="form-check">
          <input class="form-check-input" type="checkbox" id="g1" checked>
          <label class="form-check-label" for="g1">Moradabad Brass</label>
        </div>
        <div class="form-check">
          <input class="form-check-input" type="checkbox" id="g2" checked>
          <label class="form-check-label" for="g2">Banarasi Handloom</label>
        </div>
      </div>
      <button class="btn btn-primary w-100 py-2 fw-semibold" type="button">Apply Filters</button>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: {},
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-dropdown-action-menu',
    name: 'Rich Action Dropdown Menu',
    category: 'navigation',
    description: 'Dropdown menu with item icons, subtle dividers, headers, and badge indicators.',
    icon: 'menu_open',
    tags: ['dropdown', 'menu', 'popup', 'actions'],
    htmlMarkup: `<div class="dropdown my-2">
  <button class="btn btn-secondary dropdown-toggle d-inline-flex align-items-center gap-2" type="button" data-bs-toggle="dropdown" aria-expanded="false">
    <span class="material-symbols-outlined fs-6" translate="no">account_circle</span>
    <span>Account Options</span>
  </button>
  <ul class="dropdown-menu shadow-lg border rounded-3 p-2" style="min-width: 240px;">
    <li><h6 class="dropdown-header text-uppercase text-body-secondary small fw-bold">Patron Portal</h6></li>
    <li><a class="dropdown-item rounded-2 d-flex align-items-center gap-2 py-2" href="#"><span class="material-symbols-outlined fs-6">local_shipping</span> My Orders & Tracking</a></li>
    <li><a class="dropdown-item rounded-2 d-flex align-items-center gap-2 py-2" href="#"><span class="material-symbols-outlined fs-6">account_balance_wallet</span> Guild Wallet & Credits</a></li>
    <li><a class="dropdown-item rounded-2 d-flex align-items-center gap-2 py-2" href="#"><span class="material-symbols-outlined fs-6">mark_as_unread</span> Delivery Addresses</a></li>
    <li><hr class="dropdown-divider"></li>
    <li><a class="dropdown-item rounded-2 d-flex align-items-center gap-2 py-2 text-danger" href="#"><span class="material-symbols-outlined fs-6">logout</span> Sign Out</a></li>
  </ul>
</div>`,
    bootstrapClasses: 'dropdown my-2',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },

  // =========================================================================
  // 5. CARDS & LAYOUT
  // =========================================================================
  {
    id: 'bs-card-product',
    name: 'Artisan Product Showcase Card',
    category: 'cards',
    description: 'Rich e-commerce product card with image ratio, price, badges, and instant cart button.',
    icon: 'storefront',
    tags: ['card', 'product', 'ecommerce', 'item', 'shop'],
    htmlMarkup: `<div class="card shadow-sm border rounded-4 overflow-hidden h-100 transition-all hover-shadow" style="max-width: 320px;">
  <div class="position-relative">
    <img src="https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600" class="card-img-top object-fit-cover" alt="Artisan Brass Urli" style="height: 220px;">
    <span class="position-absolute top-0 start-0 m-2 badge text-bg-warning rounded-pill shadow-xs">
      GI Verified
    </span>
  </div>
  <div class="card-body p-3 d-flex flex-col justify-content-between">
    <div>
      <span class="text-body-secondary small text-uppercase tracking-wider fw-semibold">Moradabad Guild</span>
      <h6 class="card-title fw-bold text-body-emphasis mt-1 mb-2">Royal Brass Peacock Urli (14")</h6>
      <p class="card-text text-body-secondary small line-clamp-2">
        Hand-cast in virgin bell metal with royal plumage engraving and traditional temple patina.
      </p>
    </div>
    <div class="d-flex align-items-center justify-content-between pt-3 mt-2 border-top">
      <div>
        <span class="fs-5 fw-bold text-primary font-monospace">₹14,999</span>
        <span class="text-body-tertiary small text-decoration-line-through ms-1">₹18,500</span>
      </div>
      <button type="button" class="btn btn-sm btn-primary rounded-pill px-3 fw-semibold">
        + Add to Bag
      </button>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'card shadow-sm border rounded-4 overflow-hidden h-100',
    defaultStyles: {
      maxWidth: '320px',
      margin: '8px auto',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-card-horizontal',
    name: 'Horizontal Media Spotlight Card',
    category: 'cards',
    description: 'Horizontal media card with side-by-side craft photography and narrative text.',
    icon: 'view_agenda',
    tags: ['card', 'horizontal', 'media', 'spotlight', 'artisan'],
    htmlMarkup: `<div class="card mb-3 shadow-sm border rounded-4 overflow-hidden" style="max-width: 640px;">
  <div class="row g-0 align-items-center">
    <div class="col-md-5">
      <img src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600" class="img-fluid rounded-start h-100 object-fit-cover" alt="Banarasi Silk Weave" style="min-height: 220px;">
    </div>
    <div class="col-md-7">
      <div class="card-body p-4">
        <span class="badge text-bg-success rounded-pill mb-2">Varanasi Atelier</span>
        <h5 class="card-title fw-bold text-body-emphasis">Pure Katan Silk Zari Saree</h5>
        <p class="card-text text-body-secondary small">Woven across 28 days by master weaver S. Ansari using electroplated silver and gold zari on pure mulberry threads.</p>
        <div class="d-flex align-items-center justify-content-between pt-2 border-top">
          <span class="fw-bold text-emerald-600 fs-5">₹26,997</span>
          <a href="#" class="btn btn-outline-primary btn-sm rounded-pill px-3">View Heritage Story →</a>
        </div>
      </div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'card mb-3 shadow-sm border rounded-4 overflow-hidden',
    defaultStyles: {
      maxWidth: '640px',
      margin: '12px auto',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-card-grid-3col',
    name: '3-Column Feature Cards Grid',
    category: 'cards',
    description: 'Responsive 3-column grid featuring craft value pillars with icons and subtle borders.',
    icon: 'grid_view',
    tags: ['grid', 'cards', 'columns', 'features', 'pillars'],
    htmlMarkup: `<div class="row g-3 my-3">
  <div class="col-md-4">
    <div class="p-4 rounded-4 border bg-body h-100 shadow-xs text-center">
      <div class="d-inline-flex p-3 rounded-circle bg-primary-subtle text-primary mb-3">
        <span class="material-symbols-outlined fs-3" translate="no">verified_user</span>
      </div>
      <h6 class="fw-bold text-body-emphasis mb-1">GI Authenticity Seal</h6>
      <p class="text-body-secondary small mb-0">Every product ships with a verifiable geographic indication seal linked to the registered artisan guild.</p>
    </div>
  </div>
  <div class="col-md-4">
    <div class="p-4 rounded-4 border bg-body h-100 shadow-xs text-center">
      <div class="d-inline-flex p-3 rounded-circle bg-success-subtle text-success mb-3">
        <span class="material-symbols-outlined fs-3" translate="no">local_shipping</span>
      </div>
      <h6 class="fw-bold text-body-emphasis mb-1">Insured Guild Transit</h6>
      <p class="text-body-secondary small mb-0">Specialized wooden crate packing with zero-liability full transit insurance right to your doorstep.</p>
    </div>
  </div>
  <div class="col-md-4">
    <div class="p-4 rounded-4 border bg-body h-100 shadow-xs text-center">
      <div class="d-inline-flex p-3 rounded-circle bg-warning-subtle text-warning mb-3">
        <span class="material-symbols-outlined fs-3" translate="no">handshake</span>
      </div>
      <h6 class="fw-bold text-body-emphasis mb-1">Fair Trade SellerHub</h6>
      <p class="text-body-secondary small mb-0">Direct remuneration without intermediary margin splits goes directly into the artisan collective account.</p>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'row g-3 my-3',
    defaultStyles: {
      margin: '16px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-hero-jumbotron',
    name: 'Hero Jumbotron Banner',
    category: 'cards',
    description: 'Grand hero showcase banner with call-to-action buttons and contrasting background.',
    icon: 'featured_video',
    tags: ['hero', 'banner', 'jumbotron', 'cta', 'showcase'],
    htmlMarkup: `<div class="p-5 text-center bg-body-tertiary rounded-4 border shadow-sm my-3">
  <h1 class="text-body-emphasis fw-bold display-5">The SellerHub Artisan Storefront</h1>
  <p class="col-lg-8 mx-auto fs-5 text-body-secondary mt-3 mb-4">
    Explore certified GI heritage crafts, direct from India's most celebrated master weavers and metalsmiths. Uncompromising authenticity, certified provenance.
  </p>
  <div class="d-inline-flex gap-2 mb-3">
    <button class="d-inline-flex align-items-center btn btn-primary btn-lg px-4 rounded-pill" type="button">
      Explore Autumn Collection →
    </button>
    <button class="btn btn-outline-secondary btn-lg px-4 rounded-pill" type="button">
      Watch Guild Film
    </button>
  </div>
</div>`,
    bootstrapClasses: 'p-5 text-center bg-body-tertiary rounded-4 border shadow-sm my-3',
    defaultStyles: {
      margin: '20px auto',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-carousel-slideshow',
    name: 'Carousel Image Slideshow with Captions',
    category: 'cards',
    description: 'Full-featured image carousel with slide indicators, prev/next arrows, and rich captions.',
    icon: 'view_carousel',
    tags: ['carousel', 'slider', 'slideshow', 'banner'],
    htmlMarkup: `<div id="bsHeroCarousel" class="carousel slide carousel-fade rounded-4 overflow-hidden shadow-lg" data-bs-ride="carousel" style="max-width: 800px;">
  <div class="carousel-indicators">
    <button type="button" data-bs-target="#bsHeroCarousel" data-bs-slide-to="0" class="active" aria-current="true" aria-label="Slide 1"></button>
    <button type="button" data-bs-target="#bsHeroCarousel" data-bs-slide-to="1" aria-label="Slide 2"></button>
    <button type="button" data-bs-target="#bsHeroCarousel" data-bs-slide-to="2" aria-label="Slide 3"></button>
  </div>
  <div class="carousel-inner">
    <div class="carousel-item active">
      <img src="https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=900" class="d-block w-100" alt="Moradabad Brass" style="height: 380px; object-fit: cover;">
      <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-50 rounded-3 p-3">
        <h5 class="fw-bold text-white">Moradabad Sand-Cast Brassware</h5>
        <p class="small text-white-50">Hand-finished with imperial patina by 4th-generation metalsmiths.</p>
      </div>
    </div>
    <div class="carousel-item">
      <img src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=900" class="d-block w-100" alt="Banarasi Silk" style="height: 380px; object-fit: cover;">
      <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-50 rounded-3 p-3">
        <h5 class="fw-bold text-white">Banarasi Katan Silk Zari</h5>
        <p class="small text-white-50">Pure mulberry silk handloom with real silver and gold thread work.</p>
      </div>
    </div>
    <div class="carousel-item">
      <img src="https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=900" class="d-block w-100" alt="Jaipur Pottery" style="height: 380px; object-fit: cover;">
      <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-50 rounded-3 p-3">
        <h5 class="fw-bold text-white">Jaipur Egyptian Blue Quartz Pottery</h5>
        <p class="small text-white-50">Dough-kneaded quartz and natural gum glaze without clay.</p>
      </div>
    </div>
  </div>
  <button class="carousel-control-prev" type="button" data-bs-target="#bsHeroCarousel" data-bs-slide="prev">
    <span class="carousel-control-prev-icon" aria-hidden="true"></span>
    <span class="visually-hidden">Previous</span>
  </button>
  <button class="carousel-control-next" type="button" data-bs-target="#bsHeroCarousel" data-bs-slide="next">
    <span class="carousel-control-next-icon" aria-hidden="true"></span>
    <span class="visually-hidden">Next</span>
  </button>
</div>`,
    bootstrapClasses: 'carousel slide carousel-fade rounded-4 overflow-hidden shadow-lg',
    defaultStyles: {
      maxWidth: '800px',
      margin: '16px auto',
    },
    defaultJs: ``,
    customAttributes: {
      'data-bs-ride': 'carousel',
    },
  },

  // =========================================================================
  // 6. FEEDBACK & OVERLAYS
  // =========================================================================
  {
    id: 'bs-accordion-faq',
    name: 'Collapsible FAQ Accordion',
    category: 'feedback',
    description: 'Smooth collapsible accordion for store shipping questions, return policies, and GI certificates.',
    icon: 'expand_circle_down',
    tags: ['accordion', 'faq', 'collapse', 'questions'],
    htmlMarkup: `<div class="accordion shadow-sm rounded-4 overflow-hidden" id="bsFaqAccordion" style="max-width: 680px;">
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button fw-semibold" type="button" data-bs-toggle="collapse" data-bs-target="#collapseOne" aria-expanded="true" aria-controls="collapseOne">
        How is Geographic Indication (GI) provenance authenticated?
      </button>
    </h2>
    <div id="collapseOne" class="accordion-collapse collapse show" data-bs-parent="#bsFaqAccordion">
      <div class="accordion-body text-body-secondary small">
        Every heirloom piece is registered with the respective state artisan board. A wax-sealed certificate carrying the master artisan's guild registry number and QR tag accompanies the parcel.
      </div>
    </div>
  </div>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button collapsed fw-semibold" type="button" data-bs-toggle="collapse" data-bs-target="#collapseTwo" aria-expanded="false" aria-controls="collapseTwo">
        What packing standards are followed for delicate pottery and brass?
      </button>
    </h2>
    <div id="collapseTwo" class="accordion-collapse collapse" data-bs-parent="#bsFaqAccordion">
      <div class="accordion-body text-body-secondary small">
        Items undergo triple-layer thermocol casing, custom wooden crating, and corner cushions. Fully insured against any transit shock.
      </div>
    </div>
  </div>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button collapsed fw-semibold" type="button" data-bs-toggle="collapse" data-bs-target="#collapseThree" aria-expanded="false" aria-controls="collapseThree">
        Can I commission a custom inscription or dimension?
      </button>
    </h2>
    <div id="collapseThree" class="accordion-collapse collapse" data-bs-parent="#bsFaqAccordion">
      <div class="accordion-body text-body-secondary small">
        Yes! Select the "Bespoke Request" button or contact our Heritage Concierge to communicate directly with the guild for personalized metal engraving or custom saree border weaves.
      </div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'accordion shadow-sm rounded-4 overflow-hidden',
    defaultStyles: {
      maxWidth: '680px',
      margin: '16px auto',
    },
    defaultJs: `// Vanilla toggle accordion fallback
document.addEventListener('click', function(e) {
  const accBtn = e.target.closest('#bsFaqAccordion .accordion-button');
  if (accBtn) {
    const targetSel = accBtn.getAttribute('data-bs-target');
    const target = document.querySelector(targetSel);
    const isExpanded = accBtn.getAttribute('aria-expanded') === 'true';
    
    // Close other items
    const accRoot = accBtn.closest('#bsFaqAccordion');
    accRoot.querySelectorAll('.accordion-collapse').forEach(c => c.classList.remove('show'));
    accRoot.querySelectorAll('.accordion-button').forEach(b => {
      b.classList.add('collapsed');
      b.setAttribute('aria-expanded', 'false');
    });

    if (!isExpanded && target) {
      accBtn.classList.remove('collapsed');
      accBtn.setAttribute('aria-expanded', 'true');
      target.classList.add('show');
    }
  }
});`,
    customAttributes: {},
  },
  {
    id: 'bs-dismissible-alert',
    name: 'Dismissible Notice Alert',
    category: 'feedback',
    description: 'Color-coded banner alert with close button for sale announcements and order alerts.',
    icon: 'info',
    tags: ['alert', 'notice', 'banner', 'dismissible'],
    htmlMarkup: `<div class="alert alert-info alert-dismissible fade show rounded-3 shadow-xs d-flex align-items-center gap-2" role="alert">
  <span class="material-symbols-outlined fs-5" translate="no">verified</span>
  <div>
    <strong>Diwali Festive Dispatch Notice:</strong> All orders placed before 4 PM ship same-day with complimentary gift wrapping and brass diya.
  </div>
  <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
</div>`,
    bootstrapClasses: 'alert alert-info alert-dismissible fade show rounded-3 shadow-xs d-flex align-items-center gap-2',
    defaultStyles: {
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {
      role: 'alert',
    },
  },
  {
    id: 'bs-modal-dialog',
    name: 'Interactive Modal Dialog',
    category: 'feedback',
    description: 'Dialog window overlay with backdrop, header, body message, and confirm/dismiss actions.',
    icon: 'chat_bubble',
    tags: ['modal', 'dialog', 'popup', 'overlay'],
    htmlMarkup: `<div class="my-3">
  <!-- Trigger Button -->
  <button type="button" class="btn btn-primary d-inline-flex align-items-center gap-2 rounded-pill px-4" data-bs-toggle="modal" data-bs-target="#bsArtisanModal">
    <span class="material-symbols-outlined fs-6" translate="no">history_edu</span>
    <span>View Guild Certificate</span>
  </button>

  <!-- Modal Structure -->
  <div class="modal fade" id="bsArtisanModal" tabindex="-1" aria-labelledby="bsArtisanModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content rounded-4 shadow-lg border">
        <div class="modal-header border-bottom">
          <h5 class="modal-title fw-bold text-body-emphasis d-flex align-items-center gap-2" id="bsArtisanModalLabel">
            <span class="material-symbols-outlined text-warning fs-5" translate="no">verified</span>
            <span>GI Registry Authentication Certificate</span>
          </h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body p-4 text-body-secondary small">
          <p class="mb-2"><strong>Guild Registration No:</strong> GI/IND/2026/MOR-0941</p>
          <p class="mb-2"><strong>Heritage Center:</strong> Moradabad Bell Metal Collective, Uttar Pradesh</p>
          <p class="mb-0">This certifies that the purchased item is crafted from sovereign 78/22 bell metal alloys using lost-wax sand molds, complying with national handicraft standards.</p>
        </div>
        <div class="modal-footer border-top bg-body-tertiary">
          <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3" data-bs-dismiss="modal">Close</button>
          <button type="button" class="btn btn-sm btn-success rounded-pill px-3">Download PDF Seal</button>
        </div>
      </div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-3',
    defaultStyles: {
      margin: '12px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-progress-bar',
    name: 'Striped Animated Progress Bar',
    category: 'feedback',
    description: 'Multi-color progress bar with striped animation indicating order packing or goal progress.',
    icon: 'hourglass_top',
    tags: ['progress', 'meter', 'bar', 'loader'],
    htmlMarkup: `<div class="p-3 border rounded-3 bg-body shadow-sm my-2" style="max-width: 520px;">
  <div class="d-flex justify-content-between small fw-semibold mb-1">
    <span>Order Dispatch Pipeline</span>
    <span class="text-primary font-monospace">75% Complete</span>
  </div>
  <div class="progress" role="progressbar" aria-label="Order Dispatch Progress" aria-valuenow="75" aria-valuemin="0" aria-valuemax="100" style="height: 14px;">
    <div class="progress-bar progress-bar-striped progress-bar-animated bg-success" style="width: 75%"></div>
  </div>
  <div class="d-flex justify-content-between text-body-tertiary text-[10px] mt-1">
    <span>Casting</span>
    <span>Engraving</span>
    <span class="fw-bold text-success">GI Inspection</span>
    <span>Dispatched</span>
  </div>
</div>`,
    bootstrapClasses: 'p-3 border rounded-3 bg-body shadow-sm my-2',
    defaultStyles: {
      maxWidth: '520px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-spinners',
    name: 'Loading Spinners & Pulse Badges',
    category: 'feedback',
    description: 'Circular and grow loading spinners for async actions, checkout processing, and updates.',
    icon: 'progress_activity',
    tags: ['spinner', 'loader', 'loading', 'async'],
    htmlMarkup: `<div class="d-flex flex-wrap align-items-center gap-3 p-3 border rounded-3 bg-body shadow-sm">
  <div class="spinner-border text-primary" role="status">
    <span class="visually-hidden">Loading...</span>
  </div>
  <div class="spinner-grow text-success" role="status">
    <span class="visually-hidden">Syncing live...</span>
  </div>
  <button class="btn btn-primary" type="button" disabled>
    <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
    <span role="status">Synchronizing Guild Stock...</span>
  </button>
</div>`,
    bootstrapClasses: 'd-flex flex-wrap align-items-center gap-3 p-3 border rounded-3 bg-body shadow-sm',
    defaultStyles: {
      margin: '12px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-toast-notification',
    name: 'Live Toast Notification',
    category: 'feedback',
    description: 'Compact corner toast message with timestamp and close button for real-time buyer actions.',
    icon: 'notifications',
    tags: ['toast', 'notification', 'alert', 'popup'],
    htmlMarkup: `<div class="toast show shadow-lg border rounded-3 bg-body my-2" role="alert" aria-live="assertive" aria-atomic="true" style="max-width: 360px;">
  <div class="toast-header border-bottom">
    <span class="material-symbols-outlined text-success fs-5 me-2" translate="no">check_circle</span>
    <strong class="me-auto text-body-emphasis">Item Added to Bag</strong>
    <small class="text-body-secondary">Just now</small>
    <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>
  </div>
  <div class="toast-body small text-body-secondary">
    "Royal Peacock Brass Urli (14")" has been added to your shopping bag. Free express delivery applied.
  </div>
</div>`,
    bootstrapClasses: 'toast show shadow-lg border rounded-3 bg-body my-2',
    defaultStyles: {
      maxWidth: '360px',
      margin: '8px 0px',
    },
    defaultJs: ``,
    customAttributes: {
      role: 'alert',
    },
  },

  // =========================================================================
  // 7. TABLES & LISTS
  // =========================================================================
  {
    id: 'bs-table-responsive',
    name: 'Responsive Striped Data Table',
    category: 'tables',
    description: 'Mobile-responsive striped and hoverable table with status badges and currency formatting.',
    icon: 'table_rows',
    tags: ['table', 'data', 'responsive', 'inventory', 'list'],
    htmlMarkup: `<div class="table-responsive rounded-3 border shadow-sm my-3" style="max-width: 760px;">
  <table class="table table-striped table-hover align-middle mb-0">
    <thead class="table-light">
      <tr>
        <th scope="col" class="py-3 px-3">Craft Item</th>
        <th scope="col" class="py-3">Guild Provenance</th>
        <th scope="col" class="py-3">Stock Status</th>
        <th scope="col" class="py-3 text-end px-3">Direct Price</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="px-3 fw-semibold">Peacock Brass Urli</td>
        <td>Moradabad</td>
        <td><span class="badge text-bg-success rounded-pill">In Stock (14)</span></td>
        <td class="text-end px-3 font-monospace fw-bold">₹14,999</td>
      </tr>
      <tr>
        <td class="px-3 fw-semibold">Banarasi Katan Silk</td>
        <td>Varanasi</td>
        <td><span class="badge text-bg-warning rounded-pill">Few Remaining</span></td>
        <td class="text-end px-3 font-monospace fw-bold">₹26,997</td>
      </tr>
      <tr>
        <td class="px-3 fw-semibold">Blue Quartz Pottery Vase</td>
        <td>Jaipur</td>
        <td><span class="badge text-bg-success rounded-pill">In Stock (8)</span></td>
        <td class="text-end px-3 font-monospace fw-bold">₹8,499</td>
      </tr>
      <tr>
        <td class="px-3 fw-semibold">Walnut Carved Chest</td>
        <td>Kashmir</td>
        <td><span class="badge text-bg-secondary rounded-pill">Backorder</span></td>
        <td class="text-end px-3 font-monospace fw-bold">₹19,200</td>
      </tr>
    </tbody>
  </table>
</div>`,
    bootstrapClasses: 'table-responsive rounded-3 border shadow-sm my-3',
    defaultStyles: {
      maxWidth: '760px',
      margin: '16px auto',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-list-group',
    name: 'Interactive List Group with Badges',
    category: 'tables',
    description: 'Vertical list group with icon bullets, active state, item count pills, and hover transitions.',
    icon: 'format_list_bulleted',
    tags: ['list', 'list group', 'categories', 'badges'],
    htmlMarkup: `<div class="list-group shadow-sm rounded-4 overflow-hidden mb-3" style="max-width: 440px;">
  <a href="#" class="list-group-item list-group-item-action active d-flex justify-content-between align-items-center py-3 px-3" aria-current="true">
    <div class="d-flex align-items-center gap-2">
      <span class="material-symbols-outlined fs-5" translate="no">diamond</span>
      <span class="fw-semibold">All GI Certified Collections</span>
    </div>
    <span class="badge bg-light text-primary rounded-pill">54</span>
  </a>
  <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3 px-3">
    <div class="d-flex align-items-center gap-2">
      <span class="material-symbols-outlined fs-5 text-warning" translate="no">fireplace</span>
      <span>Moradabad Sand-Cast Brassware</span>
    </div>
    <span class="badge bg-primary-subtle text-primary rounded-pill">18</span>
  </a>
  <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3 px-3">
    <div class="d-flex align-items-center gap-2">
      <span class="material-symbols-outlined fs-5 text-success" translate="no">local_florist</span>
      <span>Varanasi Pure Katan Silk Handloom</span>
    </div>
    <span class="badge bg-primary-subtle text-primary rounded-pill">24</span>
  </a>
  <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3 px-3">
    <div class="d-flex align-items-center gap-2">
      <span class="material-symbols-outlined fs-5 text-info" translate="no">water_drop</span>
      <span>Jaipur Quartz Blue Glazed Pottery</span>
    </div>
    <span class="badge bg-primary-subtle text-primary rounded-pill">12</span>
  </a>
</div>`,
    bootstrapClasses: 'list-group shadow-sm rounded-4 overflow-hidden mb-3',
    defaultStyles: {
      maxWidth: '440px',
      margin: '12px auto',
    },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-pricing-table',
    name: 'Artisan Commission Tiers Comparison',
    category: 'tables',
    description: 'Side-by-side tier comparison cards with checklist features and direct commission CTA.',
    icon: 'sell',
    tags: ['pricing', 'table', 'tier', 'comparison', 'cards'],
    htmlMarkup: `<div class="row row-cols-1 row-cols-md-3 mb-3 text-center g-3 my-2">
  <div class="col">
    <div class="card mb-4 rounded-4 shadow-xs border h-100">
      <div class="card-header py-3 bg-body-tertiary">
        <h5 class="my-0 fw-bold">Individual Patron</h5>
      </div>
      <div class="card-body d-flex flex-column justify-content-between">
        <div>
          <h2 class="card-title pricing-card-title fw-bold">₹0<small class="text-body-secondary fw-light">/mo</small></h2>
          <ul class="list-unstyled mt-3 mb-4 text-start small space-y-2">
            <li>✓ Access to all curated catalog items</li>
            <li>✓ Standard insured delivery</li>
            <li>✓ Digital authenticity certificate</li>
            <li class="text-body-tertiary">✗ Guild custom commission priority</li>
          </ul>
        </div>
        <button type="button" class="w-100 btn btn-outline-primary rounded-pill py-2">Join as Patron</button>
      </div>
    </div>
  </div>
  <div class="col">
    <div class="card mb-4 rounded-4 shadow-sm border-primary h-100 position-relative">
      <span class="position-absolute top-0 start-50 translate-middle badge rounded-pill bg-primary px-3 py-1.5 shadow-sm">
        Most Celebrated
      </span>
      <div class="card-header py-3 bg-primary text-white">
        <h5 class="my-0 fw-bold">Heritage Guild Collector</h5>
      </div>
      <div class="card-body d-flex flex-column justify-content-between">
        <div>
          <h2 class="card-title pricing-card-title fw-bold">₹2,499<small class="text-body-secondary fw-light">/yr</small></h2>
          <ul class="list-unstyled mt-3 mb-4 text-start small space-y-2">
            <li>✓ Everything in Individual Patron</li>
            <li>✓ 15% discount on all artisan workshops</li>
            <li>✓ Wax-sealed physical GI parchment</li>
            <li>✓ Priority queue on limited loom runs</li>
          </ul>
        </div>
        <button type="button" class="w-100 btn btn-primary rounded-pill py-2 shadow-sm">Become a Collector</button>
      </div>
    </div>
  </div>
  <div class="col">
    <div class="card mb-4 rounded-4 shadow-xs border h-100">
      <div class="card-header py-3 bg-body-tertiary">
        <h5 class="my-0 fw-bold">Museum / Atelier Institution</h5>
      </div>
      <div class="card-body d-flex flex-column justify-content-between">
        <div>
          <h2 class="card-title pricing-card-title fw-bold">Custom<small class="text-body-secondary fw-light"></small></h2>
          <ul class="list-unstyled mt-3 mb-4 text-start small space-y-2">
            <li>✓ Bespoke masterwork commissions</li>
            <li>✓ Dedicated curator concierge</li>
            <li>✓ Full archival provenance dossier</li>
            <li>✓ Custom display pedestals & crating</li>
          </ul>
        </div>
        <button type="button" class="w-100 btn btn-outline-primary rounded-pill py-2">Contact Atelier Concierge</button>
      </div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'row row-cols-1 row-cols-md-3 mb-3 text-center g-3 my-2',
    defaultStyles: {
      margin: '16px 0px',
    },
    defaultJs: ``,
    customAttributes: {},
  },

  // =========================================================================
  // 8. ADDITIONAL SEMANTIC HTML5 & COMMERCE COMPONENTS (13 NEW)
  // =========================================================================
  {
    id: 'bs-split-2col-grid',
    name: 'Responsive 2-Column Split Grid',
    category: 'layout',
    description: 'Balanced 2-column content and media split section with responsive stacking.',
    icon: 'view_column_2',
    tags: ['layout', 'split', 'columns', 'grid', 'responsive'],
    htmlMarkup: `<section class="row align-items-center g-4 py-4">
  <div class="col-12 col-lg-6">
    <span class="badge bg-success-subtle text-success rounded-pill px-3 py-1 mb-2">Featured Collection</span>
    <h2 class="h2 fw-bold mb-2">Designed for Everyday Craftsmanship</h2>
    <p class="text-body-secondary mb-3">Pair editorial storytelling with direct collection discovery using semantic two-column grids.</p>
    <a href="shop.html" class="btn btn-primary rounded-pill px-4">Explore Catalog</a>
  </div>
  <div class="col-12 col-lg-6">
    <div class="p-4 rounded-4 border bg-body-tertiary text-center">
      <h3 class="h5 fw-semibold mb-1">Curated Showcase Frame</h3>
      <p class="small text-body-secondary mb-0">Drop an image, video, or featured product card into this column.</p>
    </div>
  </div>
</section>`,
    bootstrapClasses: 'container py-3',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { role: 'region', 'aria-label': 'Split showcase' },
  },
  {
    id: 'bs-sticky-promo-strip',
    name: 'Announcement & Promo Strip',
    category: 'layout',
    description: 'Compact full-width promotional strip with dismiss button and CTA link.',
    icon: 'campaign',
    tags: ['promo', 'banner', 'announcement', 'strip', 'offer'],
    htmlMarkup: `<div class="alert alert-dark d-flex flex-wrap align-items-center justify-content-between gap-2 rounded-3 mb-0 py-2 px-3" role="region" aria-label="Store promotion">
  <div class="d-flex align-items-center gap-2 small">
    <span class="badge text-bg-warning">LIMITED OFFER</span>
    <span>Complimentary insured express shipping on orders above ₹2,499.</span>
  </div>
  <a href="shop.html" class="btn btn-sm btn-outline-light rounded-pill px-3">Shop Now</a>
</div>`,
    bootstrapClasses: 'w-100',
    defaultStyles: { margin: '4px 0px' },
    defaultJs: ``,
    customAttributes: { role: 'region' },
  },
  {
    id: 'bs-trust-metrics-bar',
    name: '4-Column Trust & KPI Bar',
    category: 'layout',
    description: 'High-trust storefront metrics strip highlighting ratings, orders, SLA, and guarantee.',
    icon: 'verified',
    tags: ['trust', 'metrics', 'kpi', 'stats', 'guarantee'],
    htmlMarkup: `<div class="row row-cols-2 row-cols-md-4 g-3 py-3 text-center">
  <div class="col"><div class="p-3 rounded-3 border bg-body-tertiary"><div class="h4 fw-bold mb-0">12,500+</div><div class="small text-body-secondary">Verified Orders</div></div></div>
  <div class="col"><div class="p-3 rounded-3 border bg-body-tertiary"><div class="h4 fw-bold mb-0">4.9 ★</div><div class="small text-body-secondary">Customer Rating</div></div></div>
  <div class="col"><div class="p-3 rounded-3 border bg-body-tertiary"><div class="h4 fw-bold mb-0">100%</div><div class="small text-body-secondary">Transit Insured</div></div></div>
  <div class="col"><div class="p-3 rounded-3 border bg-body-tertiary"><div class="h4 fw-bold mb-0">24–48h</div><div class="small text-body-secondary">Express Dispatch</div></div></div>
</div>`,
    bootstrapClasses: 'container py-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { role: 'region', 'aria-label': 'Store trust metrics' },
  },
  {
    id: 'bs-section-eyebrow-header',
    name: 'Eyebrow Section Header',
    category: 'typography',
    description: 'Centered editorial section header with eyebrow label, H2 title, and subtitle.',
    icon: 'title',
    tags: ['heading', 'eyebrow', 'title', 'header', 'typography'],
    htmlMarkup: `<header class="text-center mx-auto py-3" style="max-width: 680px;">
  <span class="text-uppercase fw-bold small text-success d-block mb-1" style="letter-spacing: 0.12em;">Curated Provenance</span>
  <h2 class="h2 fw-bold mb-2">Signature Creations &amp; Guild Editions</h2>
  <p class="text-body-secondary mb-0">Every piece is inspected for material authenticity, finish quality, and safe transit packaging.</p>
</header>`,
    bootstrapClasses: 'py-3',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-timeline-steps',
    name: 'Process & Craft Timeline',
    category: 'typography',
    description: 'Numbered ordered-list (<ol>) step timeline for order fulfillment or crafting stages.',
    icon: 'timeline',
    tags: ['steps', 'timeline', 'process', 'ordered-list', 'workflow'],
    htmlMarkup: `<ol class="list-group list-group-numbered rounded-3 overflow-hidden">
  <li class="list-group-item d-flex justify-content-between align-items-start py-3">
    <div class="ms-2 me-auto"><div class="fw-bold">Order Confirmed</div><span class="small text-body-secondary">Instant SMS &amp; email confirmation with provenance ID.</span></div>
    <span class="badge text-bg-success rounded-pill">Step 1</span>
  </li>
  <li class="list-group-item d-flex justify-content-between align-items-start py-3">
    <div class="ms-2 me-auto"><div class="fw-bold">Quality Inspection &amp; Cushion Pack</div><span class="small text-body-secondary">Multi-layer protective crating with tamper seal.</span></div>
    <span class="badge text-bg-primary rounded-pill">Step 2</span>
  </li>
  <li class="list-group-item d-flex justify-content-between align-items-start py-3">
    <div class="ms-2 me-auto"><div class="fw-bold">Insured Express Delivery</div><span class="small text-body-secondary">Live tracking link from dispatch to doorstep.</span></div>
    <span class="badge text-bg-secondary rounded-pill">Step 3</span>
  </li>
</ol>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-whatsapp-concierge-cta',
    name: 'Concierge Dual CTA Bar',
    category: 'buttons',
    description: 'Dual action bar for direct customer support and catalog navigation.',
    icon: 'support_agent',
    tags: ['cta', 'buttons', 'support', 'concierge', 'action'],
    htmlMarkup: `<div class="d-flex flex-wrap align-items-center justify-content-center gap-3 py-2">
  <a href="contact.html" class="btn btn-success rounded-pill px-4 py-2 fw-semibold">Chat with Concierge</a>
  <a href="shop.html" class="btn btn-outline-secondary rounded-pill px-4 py-2 fw-semibold">Browse All Products</a>
</div>`,
    bootstrapClasses: 'py-2',
    defaultStyles: { margin: '8px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-newsletter-inline-bar',
    name: 'Inline Newsletter Capture',
    category: 'forms',
    description: 'Accessible horizontal newsletter signup form with label and submit feedback.',
    icon: 'mail',
    tags: ['newsletter', 'form', 'email', 'subscribe'],
    htmlMarkup: `<form class="p-4 rounded-4 border bg-body-tertiary" onsubmit="event.preventDefault(); var msg=this.querySelector('.nl-feedback'); if(msg){msg.classList.remove('d-none');}">
  <div class="row g-2 align-items-center">
    <div class="col-12 col-md-5">
      <div class="fw-bold">Join Private Releases</div>
      <div class="small text-body-secondary">Early access to limited drops and seasonal offers.</div>
    </div>
    <div class="col-12 col-md-5">
      <label class="visually-hidden" for="bs-nl-email">Email address</label>
      <input id="bs-nl-email" type="email" required class="form-control" placeholder="you@example.com" />
    </div>
    <div class="col-12 col-md-2 d-grid">
      <button type="submit" class="btn btn-primary fw-semibold">Subscribe</button>
    </div>
  </div>
  <div class="nl-feedback d-none small text-success mt-2 fw-semibold">Subscribed! Thank you for joining.</div>
</form>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-pincode-delivery-check',
    name: 'Pincode Delivery Estimator',
    category: 'forms',
    description: 'Interactive 6-digit pincode serviceability and COD check widget.',
    icon: 'local_shipping',
    tags: ['pincode', 'delivery', 'shipping', 'form', 'cod'],
    htmlMarkup: `<form class="p-3 rounded-3 border bg-body-tertiary" onsubmit="event.preventDefault(); var inp=this.querySelector('input'); var out=this.querySelector('.pin-out'); if(out){out.textContent = (inp && inp.value.length===6) ? 'Express delivery available in 2–4 business days (COD Eligible).' : 'Enter a valid 6-digit pincode.';}">
  <label class="form-label small fw-bold mb-1" for="bs-pin-input">Check Delivery &amp; COD Availability</label>
  <div class="input-group">
    <input id="bs-pin-input" type="text" maxlength="6" pattern="[0-9]{6}" class="form-control" placeholder="Enter 6-digit pincode" />
    <button class="btn btn-outline-primary fw-semibold" type="submit">Check</button>
  </div>
  <div class="pin-out small text-body-secondary mt-2">Enter your pincode to estimate arrival date.</div>
</form>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '8px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-mega-footer-links',
    name: 'Multi-Column Footer Links',
    category: 'navigation',
    description: 'Semantic multi-column navigation links block for store policies and categories.',
    icon: 'view_agenda',
    tags: ['footer', 'links', 'navigation', 'sitemap'],
    htmlMarkup: `<nav aria-label="Footer directory" class="row row-cols-2 row-cols-md-4 g-4 py-4 border-top">
  <div class="col"><h3 class="h6 fw-bold mb-2">Shop</h3><ul class="list-unstyled small space-y-1"><li><a href="shop.html" class="link-secondary text-decoration-none">All Products</a></li><li><a href="index.html" class="link-secondary text-decoration-none">Featured</a></li></ul></div>
  <div class="col"><h3 class="h6 fw-bold mb-2">Customer Care</h3><ul class="list-unstyled small space-y-1"><li><a href="faq.html" class="link-secondary text-decoration-none">FAQ</a></li><li><a href="contact.html" class="link-secondary text-decoration-none">Contact Support</a></li></ul></div>
  <div class="col"><h3 class="h6 fw-bold mb-2">Policies</h3><ul class="list-unstyled small space-y-1"><li><a href="privacy.html" class="link-secondary text-decoration-none">Privacy Policy</a></li><li><a href="transit-insurance.html" class="link-secondary text-decoration-none">Transit Insurance</a></li></ul></div>
  <div class="col"><h3 class="h6 fw-bold mb-2">Legal</h3><ul class="list-unstyled small space-y-1"><li><a href="terms.html" class="link-secondary text-decoration-none">Terms of Service</a></li><li><a href="about.html" class="link-secondary text-decoration-none">Our Story</a></li></ul></div>
</nav>`,
    bootstrapClasses: 'container py-3',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-testimonial-quote-card',
    name: 'Verified Review Quote Card',
    category: 'cards',
    description: 'Customer testimonial card with 5-star rating, verified badge, and city.',
    icon: 'rate_review',
    tags: ['review', 'testimonial', 'card', 'rating', 'social-proof'],
    htmlMarkup: `<article class="card rounded-4 border shadow-sm p-4">
  <div class="d-flex align-items-center justify-content-between mb-2">
    <span class="text-warning fw-bold" aria-label="5 out of 5 stars">★★★★★</span>
    <span class="badge bg-success-subtle text-success rounded-pill">Verified Buyer</span>
  </div>
  <blockquote class="blockquote fs-6 mb-3">
    “Packaging was museum-grade and the brass detailing exceeded every expectation. Arrived in 3 days with full transit seal.”
  </blockquote>
  <figcaption class="blockquote-footer mb-0">Ananya Verma • <cite>Bengaluru</cite></figcaption>
</article>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-video-spotlight-card',
    name: 'Video Story Spotlight Card',
    category: 'cards',
    description: 'Responsive 16:9 HTML5 video/story spotlight frame with caption.',
    icon: 'smart_display',
    tags: ['video', 'media', 'story', 'card', 'iframe'],
    htmlMarkup: `<figure class="card rounded-4 overflow-hidden border shadow-sm">
  <div class="ratio ratio-16x9 bg-dark d-flex align-items-center justify-content-center text-white">
    <div class="text-center p-4">
      <div class="fs-2 mb-1">▶</div>
      <div class="fw-bold">Behind the Craft • Studio Process</div>
      <div class="small opacity-75">Replace with your MP4 or embed URL in HTML Code tab</div>
    </div>
  </div>
  <figcaption class="card-body py-2 px-3 small text-body-secondary">Hand-finishing and quality inspection before dispatch.</figcaption>
</figure>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-empty-state-callout',
    name: 'Accessible Empty State Callout',
    category: 'feedback',
    description: 'Clean placeholder callout for upcoming drops, sold-out collections, or notices.',
    icon: 'inbox',
    tags: ['empty', 'callout', 'notice', 'feedback'],
    htmlMarkup: `<div class="p-5 text-center rounded-4 border border-dashed bg-body-tertiary">
  <div class="fs-3 mb-2" aria-hidden="true">✦</div>
  <h3 class="h5 fw-bold mb-1">New Seasonal Collection Arriving Soon</h3>
  <p class="small text-body-secondary mx-auto mb-3" style="max-width: 420px;">Browse our currently available catalog or subscribe to receive launch alerts.</p>
  <a href="shop.html" class="btn btn-sm btn-primary rounded-pill px-4">Explore Available Items</a>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },
  {
    id: 'bs-size-chart-table',
    name: 'Responsive Size Guide Table',
    category: 'tables',
    description: 'Accessible product sizing & dimension comparison table with caption.',
    icon: 'straighten',
    tags: ['size-guide', 'table', 'dimensions', 'chart'],
    htmlMarkup: `<div class="table-responsive rounded-3 border">
  <table class="table table-striped table-hover align-middle mb-0 small">
    <caption class="px-3 py-2 text-body-secondary">Standard Dimensions &amp; Fit Reference (in inches)</caption>
    <thead class="table-dark">
      <tr><th scope="col">Size</th><th scope="col">Chest / Width</th><th scope="col">Length</th><th scope="col">Fit Profile</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">S</th><td>38"</td><td>27"</td><td>Tailored</td></tr>
      <tr><th scope="row">M</th><td>40"</td><td>28"</td><td>Regular</td></tr>
      <tr><th scope="row">L</th><td>42"</td><td>29"</td><td>Regular</td></tr>
      <tr><th scope="row">XL</th><td>44"</td><td>30"</td><td>Relaxed</td></tr>
    </tbody>
  </table>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: {},
  },

  // =========================================================================
  // 9. REACT-BOOTSTRAP LEFTOVER COMPONENTS (ACCORDION FLUSH/ALWAYS-OPEN,
  //    CLOSEBUTTON, COLLAPSE, FIGURES, IMAGES, OVERLAYS/TOOLTIPS/POPOVERS,
  //    PLACEHOLDERS, STACKS, RATIO)
  // =========================================================================
  {
    id: 'bs-accordion-always-open',
    name: 'Accordion (Always Open & Flush)',
    category: 'feedback',
    description: 'React-Bootstrap Always-Open Flush Accordion where multiple panels stay expanded simultaneously.',
    icon: 'unfold_more',
    tags: ['accordion', 'always-open', 'flush', 'collapse', 'react-bootstrap'],
    htmlMarkup: `<div class="accordion accordion-flush rounded-3 border overflow-hidden" data-rb-always-open="true">
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button fw-semibold" type="button" aria-expanded="true">
        1. Materials &amp; Craft Provenance
      </button>
    </h2>
    <div class="accordion-collapse collapse show">
      <div class="accordion-body small text-body-secondary">
        Hand-crafted in small batches using GI-verified raw materials with full artisan origin certification.
      </div>
    </div>
  </div>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button fw-semibold" type="button" aria-expanded="true">
        2. Care &amp; Preservation Guide
      </button>
    </h2>
    <div class="accordion-collapse collapse show">
      <div class="accordion-body small text-body-secondary">
        Wipe gently with a dry microfiber cloth; store away from direct moisture to preserve natural patina.
      </div>
    </div>
  </div>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button collapsed fw-semibold" type="button" aria-expanded="false">
        3. Insured Transit &amp; Return Policy
      </button>
    </h2>
    <div class="accordion-collapse collapse">
      <div class="accordion-body small text-body-secondary">
        100% transit insurance from dispatch to doorstep with 7-day hassle-free inspection returns.
      </div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: `const btns = container.querySelectorAll('.accordion-button');
btns.forEach(function (btn) {
  if (btn.dataset.rbBound) return;
  btn.dataset.rbBound = '1';
  btn.addEventListener('click', function () {
    const item = btn.closest('.accordion-item');
    const panel = item && item.querySelector('.accordion-collapse');
    if (!panel) return;
    const isOpen = panel.classList.contains('show');
    panel.classList.toggle('show', !isOpen);
    btn.classList.toggle('collapsed', isOpen);
    btn.setAttribute('aria-expanded', String(!isOpen));
  });
});`,
    customAttributes: { 'data-rb-component': 'accordion-always-open' },
  },
  {
    id: 'bs-close-button',
    name: 'CloseButton (Dismiss Controls)',
    category: 'buttons',
    description: 'React-Bootstrap accessible CloseButton variants (standard, dark surface, and disabled).',
    icon: 'close',
    tags: ['close', 'dismiss', 'button', 'react-bootstrap'],
    htmlMarkup: `<div class="d-flex flex-wrap align-items-center gap-3 p-3 rounded-3 border bg-body-tertiary">
  <div class="d-flex align-items-center gap-2">
    <span class="small fw-semibold">Dismiss Notice</span>
    <button type="button" class="btn-close" aria-label="Close" onclick="var p=this.closest('.border'); if(p){p.style.opacity='0.5';}"></button>
  </div>
  <div class="d-flex align-items-center gap-2 bg-dark text-white px-3 py-2 rounded-2" data-bs-theme="dark">
    <span class="small">Dark Surface</span>
    <button type="button" class="btn-close btn-close-white" aria-label="Close"></button>
  </div>
  <div class="d-flex align-items-center gap-2">
    <span class="small text-body-secondary">Disabled</span>
    <button type="button" class="btn-close" disabled aria-label="Disabled close"></button>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '8px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'close-button' },
  },
  {
    id: 'bs-collapse-panel',
    name: 'Collapse Toggle Panel',
    category: 'feedback',
    description: 'React-Bootstrap Collapse component with interactive toggle button and expandable card.',
    icon: 'expand_more',
    tags: ['collapse', 'toggle', 'expand', 'drawer', 'react-bootstrap'],
    htmlMarkup: `<div class="p-3 rounded-3 border bg-body-tertiary">
  <button class="btn btn-primary btn-sm rounded-pill px-3 rb-collapse-trigger" type="button" aria-expanded="false">
    Toggle Specification Details
  </button>
  <div class="collapse rb-collapse-target mt-3">
    <div class="card card-body small border rounded-3">
      <strong>Technical Specifications:</strong> Dimensions 14" × 8" × 6", Weight 2.4 kg, Hand-finished solid brass with protective lacquer coat.
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '8px 0px' },
    defaultJs: `const trigger = container.querySelector('.rb-collapse-trigger');
const target = container.querySelector('.rb-collapse-target');
if (trigger && target && !trigger.dataset.rbBound) {
  trigger.dataset.rbBound = '1';
  trigger.addEventListener('click', function () {
    const open = target.classList.toggle('show');
    trigger.setAttribute('aria-expanded', String(open));
  });
}`,
    customAttributes: { 'data-rb-component': 'collapse' },
  },
  {
    id: 'bs-figure-captioned',
    name: 'Figure with Caption',
    category: 'cards',
    description: 'React-Bootstrap Figure component with responsive rounded image and aligned caption.',
    icon: 'image',
    tags: ['figure', 'caption', 'media', 'image', 'react-bootstrap'],
    htmlMarkup: `<figure class="figure d-block p-3 rounded-4 border bg-body-tertiary text-center">
  <img src="https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=900&q=80" class="figure-img img-fluid rounded-3 mb-2" alt="Handcrafted pottery and ceramic vessels" style="max-height: 280px; width: 100%; object-fit: cover;" />
  <figcaption class="figure-caption text-end small">Hand-thrown terracotta &amp; stoneware collection • Studio Edition</figcaption>
</figure>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'figure' },
  },
  {
    id: 'bs-responsive-images',
    name: 'Image Shapes Showcase',
    category: 'cards',
    description: 'React-Bootstrap Image shapes: rounded, roundedCircle, and thumbnail variants.',
    icon: 'photo_library',
    tags: ['images', 'thumbnail', 'rounded', 'circle', 'react-bootstrap'],
    htmlMarkup: `<div class="row g-3 text-center align-items-center py-2">
  <div class="col-4">
    <img src="https://images.unsplash.com/photo-1582582494705-f8ce0b0c24f0?auto=format&fit=crop&w=400&q=80" class="img-fluid rounded-3" alt="Rounded showcase" style="aspect-ratio:1/1;object-fit:cover;" />
    <div class="small text-body-secondary mt-1">Rounded</div>
  </div>
  <div class="col-4">
    <img src="https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?auto=format&fit=crop&w=400&q=80" class="img-fluid rounded-circle" alt="Circular showcase" style="aspect-ratio:1/1;object-fit:cover;" />
    <div class="small text-body-secondary mt-1">Circle</div>
  </div>
  <div class="col-4">
    <img src="https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=400&q=80" class="img-thumbnail" alt="Thumbnail showcase" style="aspect-ratio:1/1;object-fit:cover;" />
    <div class="small text-body-secondary mt-1">Thumbnail</div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'images' },
  },
  {
    id: 'bs-tooltips-popovers',
    name: 'Overlays (Tooltips & Popovers)',
    category: 'feedback',
    description: 'React-Bootstrap OverlayTrigger with interactive Tooltip on hover and Popover on click.',
    icon: 'chat_bubble',
    tags: ['tooltip', 'popover', 'overlay', 'react-bootstrap'],
    htmlMarkup: `<div class="d-flex flex-wrap align-items-center gap-3 p-4 rounded-3 border bg-body-tertiary position-relative">
  <div class="position-relative d-inline-block">
    <button type="button" class="btn btn-outline-primary btn-sm rounded-pill px-3 rb-tooltip-btn">Hover for Tooltip</button>
    <div class="rb-tooltip-box d-none position-absolute bottom-100 start-50 translate-middle-x mb-2 px-2.5 py-1 rounded bg-dark text-white small text-nowrap shadow" role="tooltip">
      100% GI Certified Authenticity
    </div>
  </div>
  <div class="position-relative d-inline-block">
    <button type="button" class="btn btn-primary btn-sm rounded-pill px-3 rb-popover-btn">Click for Popover</button>
    <div class="rb-popover-box d-none position-absolute bottom-100 start-50 translate-middle-x mb-2 p-2.5 rounded-3 border bg-body shadow-lg" style="width: 220px; z-index: 30;" role="dialog">
      <div class="fw-bold small border-bottom pb-1 mb-1">Express Dispatch</div>
      <div class="small text-body-secondary">Orders ship within 24–48h with live tracking &amp; full transit cover.</div>
    </div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: `const tipBtn = container.querySelector('.rb-tooltip-btn');
const tipBox = container.querySelector('.rb-tooltip-box');
if (tipBtn && tipBox && !tipBtn.dataset.rbBound) {
  tipBtn.dataset.rbBound = '1';
  tipBtn.addEventListener('mouseenter', function () { tipBox.classList.remove('d-none'); });
  tipBtn.addEventListener('mouseleave', function () { tipBox.classList.add('d-none'); });
  tipBtn.addEventListener('focus', function () { tipBox.classList.remove('d-none'); });
  tipBtn.addEventListener('blur', function () { tipBox.classList.add('d-none'); });
}
const popBtn = container.querySelector('.rb-popover-btn');
const popBox = container.querySelector('.rb-popover-box');
if (popBtn && popBox && !popBtn.dataset.rbBound) {
  popBtn.dataset.rbBound = '1';
  popBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    popBox.classList.toggle('d-none');
  });
}`,
    customAttributes: { 'data-rb-component': 'overlays' },
  },
  {
    id: 'bs-placeholders-skeleton',
    name: 'Placeholders (Skeleton Card)',
    category: 'feedback',
    description: 'React-Bootstrap Placeholder glow & wave loading skeleton state for dynamic sections.',
    icon: 'hourglass_empty',
    tags: ['placeholder', 'skeleton', 'loading', 'react-bootstrap'],
    htmlMarkup: `<div class="card rounded-4 border p-3" aria-hidden="true" style="max-width: 340px;">
  <div class="placeholder-glow mb-3">
    <span class="placeholder col-12 rounded-3" style="height: 140px; display: block;"></span>
  </div>
  <div class="card-body p-1">
    <h5 class="card-title placeholder-glow"><span class="placeholder col-6 rounded"></span></h5>
    <p class="card-text placeholder-glow mb-3">
      <span class="placeholder col-7 rounded me-1"></span>
      <span class="placeholder col-4 rounded"></span>
      <span class="placeholder col-8 rounded mt-1"></span>
    </p>
    <a class="btn btn-primary disabled placeholder col-6 rounded-pill" aria-disabled="true"></a>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'placeholders' },
  },
  {
    id: 'bs-hstack-vstack',
    name: 'Stacks (hstack & vstack)',
    category: 'layout',
    description: 'React-Bootstrap Stack layout with horizontal hstack, vertical divider (.vr), and gap utilities.',
    icon: 'view_stream',
    tags: ['stack', 'hstack', 'vstack', 'flex', 'divider', 'react-bootstrap'],
    htmlMarkup: `<div class="vstack gap-3 p-3 rounded-3 border bg-body-tertiary">
  <div class="hstack gap-3 flex-wrap">
    <div class="p-2 rounded bg-body border small fw-semibold">Free Insured Shipping</div>
    <div class="vr"></div>
    <div class="p-2 rounded bg-body border small fw-semibold">7-Day Returns</div>
    <div class="vr"></div>
    <div class="p-2 rounded bg-body border small fw-semibold ms-auto">COD Available</div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '8px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'stacks' },
  },
  {
    id: 'bs-aspect-ratio',
    name: 'Aspect Ratio Embed (16:9)',
    category: 'layout',
    description: 'React-Bootstrap Ratio container for responsive 16:9, 4:3, or 1:1 media & map embeds.',
    icon: 'aspect_ratio',
    tags: ['ratio', 'embed', 'responsive', 'video', 'react-bootstrap'],
    htmlMarkup: `<div class="ratio ratio-16x9 rounded-4 overflow-hidden border bg-dark text-white">
  <div class="d-flex flex-column align-items-center justify-content-center p-4 text-center">
    <span class="badge text-bg-success rounded-pill mb-2">16:9 Responsive Ratio</span>
    <div class="fw-bold">Replace with YouTube, Vimeo, or Google Maps &lt;iframe&gt;</div>
    <div class="small opacity-75">Automatically maintains aspect ratio across all viewports</div>
  </div>
</div>`,
    bootstrapClasses: 'my-2',
    defaultStyles: { margin: '12px 0px' },
    defaultJs: ``,
    customAttributes: { 'data-rb-component': 'ratio' },
  },
];
