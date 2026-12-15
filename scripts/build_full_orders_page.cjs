const fs = require('fs');

const dash = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Extract Profile Modal
const pStart = dash.indexOf('<div id="merchant-profile-modal"');
const pEnd = dash.indexOf('</div>\n</div>\n\n<!--', pStart);
const profileModal = dash.substring(pStart, pEnd + 12);

// Extract Typography Modal
const tStart = dash.indexOf('<div id="typography-studio-modal"');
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
      typoJsLines.push(lines[i+1], lines[i+2], lines[i+3], lines[i+4]);
      break;
    }
  }
}
const typoControllers = typoJsLines.join('\n');

const currentHtml = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

// Find toast container marker
const toastMarker = '<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER';

// Remove any existing duplicate profile or typo modal
let cleaned = currentHtml;
const existingPStart = cleaned.indexOf('<div id="merchant-profile-modal"');
if (existingPStart !== -1) {
  const existingPEnd = cleaned.indexOf('<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER');
  cleaned = cleaned.substring(0, existingPStart) + cleaned.substring(existingPEnd);
}

// Insert modals before toastMarker
cleaned = cleaned.replace(toastMarker, profileModal + '\n\n' + typoModal + '\n\n' + toastMarker);

// Find DOMContentLoaded in script
const domMarker = "document.addEventListener('DOMContentLoaded'";
const scriptInsert = `
  // Merchant Profile Modal
  window.openMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) {
      m.style.display = 'flex';
      m.classList.remove('hidden');
    }
  };
  window.closeMerchantProfileModal = function() {
    const m = document.getElementById('merchant-profile-modal');
    if (m) {
      m.style.display = 'none';
      m.classList.add('hidden');
    }
  };

  // Typography Controllers
  ${typoControllers}
  window.openUniversalTypographyModal = function() {
    window.openTypographyStudioModal('font-style');
  };
`;

if (!cleaned.includes('window.openTypographyStudioModal = function')) {
  cleaned = cleaned.replace(domMarker, scriptInsert + '\n  ' + domMarker);
}

fs.writeFileSync('stitch-designs/seller_orders.html', cleaned, 'utf8');
console.log('Successfully updated seller_orders.html, new total bytes:', cleaned.length);

