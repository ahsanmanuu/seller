const fs = require('fs');
const path = require('path');

// Extract the Master Header and Footer from seller_dashboard.html
const dashboardHtml = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const headerStart = dashboardHtml.indexOf('<header');
const headerEnd = dashboardHtml.indexOf('</header>');
const rawMasterHeader = dashboardHtml.slice(headerStart, headerEnd + 9);

const footerStart = dashboardHtml.indexOf('<footer');
const footerEnd = dashboardHtml.indexOf('</footer>');
const rawMasterFooter = dashboardHtml.slice(footerStart, footerEnd + 9);

// Extract the modals: merchant-profile-modal, typography-studio-modal, seasonal-festival-modal, region-modal, network-diagnostics-modal
function extractModal(html, modalId) {
  const start = html.indexOf(`id="${modalId}"`);
  if (start === -1) return '';
  const openDiv = html.lastIndexOf('<div', start);
  // Find matching closing div
  let depth = 0;
  let pos = openDiv;
  while (pos < html.length) {
    if (html.slice(pos, pos + 4) === '<div') {
      depth++;
      pos += 4;
    } else if (html.slice(pos, pos + 6) === '</div>') {
      depth--;
      pos += 6;
      if (depth === 0) {
        return html.slice(openDiv, pos);
      }
    } else {
      pos++;
    }
  }
  return '';
}

const merchantModal = extractModal(dashboardHtml, 'merchant-profile-modal');
const typographyModal = extractModal(dashboardHtml, 'typography-studio-modal');
const seasonalModal = extractModal(dashboardHtml, 'seasonal-festival-modal');
const regionModal = extractModal(dashboardHtml, 'region-modal');
const networkModal = extractModal(dashboardHtml, 'network-diagnostics-modal');

console.log('Extracted components:');
console.log('Header length:', rawMasterHeader.length);
console.log('Footer length:', rawMasterFooter.length);
console.log('Merchant Modal length:', merchantModal.length);
console.log('Typography Modal length:', typographyModal.length);
console.log('Seasonal Modal length:', seasonalModal.length);
console.log('Region Modal length:', regionModal.length);
console.log('Network Modal length:', networkModal.length);

