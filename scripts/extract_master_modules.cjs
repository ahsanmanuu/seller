const fs = require('fs');
const path = require('path');

console.log('Starting comprehensive SellerHub system rebuild...');

// 1. Read dashboard to get master components
const dashboardHtml = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Function to extract HTML by tag and classes
function getSnippet(html, startStr, endStr) {
  const s = html.indexOf(startStr);
  if (s === -1) return '';
  const e = html.indexOf(endStr, s);
  if (e === -1) return '';
  return html.slice(s, e + endStr.length);
}

// Extract modals from dashboardHtml
function extractModal(html, modalId) {
  const start = html.indexOf(`id="${modalId}"`);
  if (start === -1) return '';
  const openDiv = html.lastIndexOf('<div', start);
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
const notificationsPopover = extractModal(dashboardHtml, 'seller-notifications-popover');

// Extract master header
const headerStart = dashboardHtml.indexOf('<header');
const headerEnd = dashboardHtml.indexOf('</header>', headerStart);
const rawMasterHeader = (headerStart !== -1 && headerEnd !== -1) ? dashboardHtml.slice(headerStart, headerEnd + 9) : '';

// Extract master footer
const footerStart = dashboardHtml.indexOf('<footer');
const footerEnd = dashboardHtml.indexOf('</footer>', footerStart);
const rawMasterFooter = (footerStart !== -1 && footerEnd !== -1) ? dashboardHtml.slice(footerStart, footerEnd + 9) : '';

console.log('Extracted all master modals, header, and footer successfully.');

// Export for builder scripts
module.exports = {
  merchantModal,
  typographyModal,
  seasonalModal,
  regionModal,
  networkModal,
  notificationsPopover,
  masterHeader: rawMasterHeader,
  rawMasterFooter,
  masterFooter: rawMasterFooter
};
