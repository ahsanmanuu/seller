const fs = require('fs');

const dash = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
let orders = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

// Extract #merchant-profile-modal
const profileStart = dash.indexOf('<!-- ========================================================================= -->\n<!-- MODAL: MERCHANT KYC & STORE IDENTITY POPUP MODAL                         -->');
const profileEnd = dash.indexOf('<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER', profileStart);

let profileModal = '';
if (profileStart !== -1 && profileEnd !== -1) {
  profileModal = dash.substring(profileStart, profileEnd);
} else {
  // alternative search
  const mStart = dash.indexOf('<div id="merchant-profile-modal"');
  if (mStart !== -1) {
    const mEnd = dash.indexOf('</div>\n</div>\n\n<!--', mStart);
    if (mEnd !== -1) profileModal = dash.substring(mStart, mEnd + 12);
  }
}

// Extract #universal-typography-modal
const typoStart = dash.indexOf('<!-- ========================================================================= -->\n<!-- MODAL: UNIVERSAL TYPOGRAPHY & FONT SCALING STUDIO                          -->');
const typoEnd = dash.indexOf('<!-- ========================================================================= -->\n<!-- MODAL: NETWORK & SIGNAL DIAGNOSTICS STUDIO', typoStart);

let typoModal = '';
if (typoStart !== -1 && typoEnd !== -1) {
  typoModal = dash.substring(typoStart, typoEnd);
}

// Extract functions for profile and typography from dash script
const jsProfileStart = dash.indexOf('window.openMerchantProfileModal = function()');
const jsProfileEnd = dash.indexOf('window.closeMerchantProfileModal = function()');
const jsProfileEnd2 = dash.indexOf('};', jsProfileEnd) + 2;

let profileJs = '';
if (jsProfileStart !== -1 && jsProfileEnd2 !== -1) {
  profileJs = dash.substring(jsProfileStart, jsProfileEnd2);
}

console.log('Profile modal length:', profileModal.length);
console.log('Typo modal length:', typoModal.length);
console.log('Profile JS length:', profileJs.length);

// Insert modals before <!-- TOAST NOTIFICATION CONTAINER
const toastMarker = '<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER';
if (orders.includes(toastMarker)) {
  orders = orders.replace(toastMarker, (profileModal || '') + '\n' + (typoModal || '') + '\n' + toastMarker);
}

// Insert JS functions before document.addEventListener('DOMContentLoaded'
const domReadyMarker = "document.addEventListener('DOMContentLoaded'";
const additionalJs = `
  // Merchant Profile Modal
  window.openMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'none';
  };

  // Typography Studio Modal
  window.openUniversalTypographyModal = function() {
    const m = document.getElementById('universal-typography-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeUniversalTypographyModal = function() {
    const m = document.getElementById('universal-typography-modal');
    if (m) m.style.display = 'none';
  };
  window.applyUniversalFontFamily = function(fontKey) {
    document.documentElement.setAttribute('data-font-family', fontKey);
    localStorage.setItem('sellerhub_universal_font_family', fontKey);
    window.sellerShowToast && window.sellerShowToast('Universal font applied: ' + fontKey, 'font_download');
  };
  window.applyUniversalFontScale = function(scalePx) {
    document.documentElement.style.setProperty('--font-scale', scalePx + 'px');
    localStorage.setItem('sellerhub_universal_font_scale', scalePx);
  };
  window.resetUniversalTypography = function() {
    window.applyUniversalFontFamily('plus-jakarta');
    window.applyUniversalFontScale(15);
  };
`;

if (orders.includes(domReadyMarker)) {
  orders = orders.replace(domReadyMarker, additionalJs + '\n  ' + domReadyMarker);
}

fs.writeFileSync('stitch-designs/seller_orders.html', orders, 'utf8');
console.log('Successfully injected modals and controllers into seller_orders.html, new size:', orders.length);

