const fs = require('fs');
const path = require('path');

const dash = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Extract Profile Modal
const pStart = dash.indexOf('<div id=\'merchant-profile-modal\'') !== -1 ? dash.indexOf('<div id=\'merchant-profile-modal\'') : dash.indexOf('<div id="merchant-profile-modal"');
const pEnd = dash.indexOf('</div>\n</div>\n\n<!--', pStart);
const profileModal = dash.substring(pStart, pEnd + 12);

// Extract Typography Modal
const tStart = dash.indexOf('<div id=\'typography-studio-modal\'') !== -1 ? dash.indexOf('<div id=\'typography-studio-modal\'') : dash.indexOf('<div id="typography-studio-modal"');
const tEnd = dash.indexOf('</div>\n</div>\n\n<!--', tStart);
const typoModal = dash.substring(tStart, tEnd + 12);

// Extract Typography controllers (lines 2982 to 3119)
const lines = dash.split('\n');
const typoJsLines = [];
let capture = false;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('// TYPOGRAPHY STUDIO MODAL CONTROLLERS')) capture = true;
  if (capture) {
    typoJsLines.push(lines[i]);
    if (lines[i].includes('window.saveTypographyStudioPreferences = function()')) {
      // grab until next function block
      typoJsLines.push(lines[i+1], lines[i+2], lines[i+3], lines[i+4], lines[i+5]);
      break;
    }
  }
}
const typoControllers = typoJsLines.join('\n');

console.log('Profile modal length:', profileModal.length);
console.log('Typo modal length:', typoModal.length);
console.log('Typo controllers length:', typoControllers.length);

const baseOrders = fs.readFileSync('scripts/seller_orders_base.html', 'utf8');

// Combine
let finalHtml = baseOrders;

// Insert modals before toast container
const toastMarker = '<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER';
finalHtml = finalHtml.replace(toastMarker, profileModal + '\n\n' + typoModal + '\n\n' + toastMarker);

// Insert controllers before DOMContentLoaded
const domReadyMarker = "document.addEventListener('DOMContentLoaded'";
finalHtml = finalHtml.replace(domReadyMarker, `
  // Merchant Profile Modal
  window.openMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'flex';
  };
  window.closeMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) m.style.display = 'none';
  };

  // Typography Controllers
  ${typoControllers}
  window.openUniversalTypographyModal = function() {
    window.openTypographyStudioModal('font-style');
  };

  ` + domReadyMarker);

fs.writeFileSync('stitch-designs/seller_orders.html', finalHtml, 'utf8');
console.log('Final stitch-designs/seller_orders.html created, total bytes:', finalHtml.length);

