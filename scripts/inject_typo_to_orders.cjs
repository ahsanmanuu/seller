const fs = require('fs');

const dash = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
let orders = fs.readFileSync('stitch-designs/seller_orders.html', 'utf8');

// Extract #typography-studio-modal
const typoModalStart = dash.indexOf('<div id="typography-studio-modal"');
const typoModalEnd = dash.indexOf('</div>\n</div>\n\n<!-- =====', typoModalStart);
const typoModal = dash.substring(typoModalStart, typoModalEnd + 12);

console.log('Extracted typoModal length:', typoModal.length);

// Extract typography controller functions
const typoFuncStart = dash.indexOf('// TYPOGRAPHY STUDIO MODAL CONTROLLERS');
const typoFuncEnd = dash.indexOf('// =========================================================================\n  // 4. NETWORK & SIGNAL TELEMETRY CONTROLLERS');
const typoFuncs = dash.substring(typoFuncStart, typoFuncEnd);

console.log('Extracted typoFuncs length:', typoFuncs.length);

// Insert modal before toast container
const toastMarker = '<!-- ========================================================================= -->\n<!-- TOAST NOTIFICATION CONTAINER';
if (orders.includes(toastMarker)) {
  orders = orders.replace(toastMarker, typoModal + '\n\n' + toastMarker);
}

// Insert JS functions before document.addEventListener
const domReadyMarker = "document.addEventListener('DOMContentLoaded'";
if (orders.includes(domReadyMarker)) {
  orders = orders.replace(domReadyMarker, typoFuncs + '\n  window.openUniversalTypographyModal = function() { window.openTypographyStudioModal("font-style"); };\n  ' + domReadyMarker);
}

fs.writeFileSync('stitch-designs/seller_orders.html', orders, 'utf8');
console.log('Successfully injected typography modal into seller_orders.html, total length:', orders.length);

