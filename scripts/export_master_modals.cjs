const fs = require('fs');
const path = require('path');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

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

const modalIds = [
  'merchant-profile-modal',
  'typography-studio-modal',
  'seasonal-festival-modal',
  'region-modal',
  'network-diagnostics-modal',
  'seller-notifications-popover',
  'membership-renew-modal',
  'membership-upgrade-modal'
];

let allModals = '';
modalIds.forEach(id => {
  const m = extractModal(d, id);
  if (m) {
    allModals += `\n<!-- Master Modal: ${id} -->\n` + m + '\n';
  } else {
    console.warn('Could not extract modal:', id);
  }
});

const dir = path.join('stitch-designs', 'master_partials');
fs.writeFileSync(path.join(dir, 'master_modals.html'), allModals, 'utf8');
console.log('Saved master_modals.html, length:', allModals.length);

