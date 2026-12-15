const fs = require('fs');
const html = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const modalIdx = html.indexOf('id="merchant-profile-modal"');
console.log('modalIdx:', modalIdx);
const scriptIdx = html.indexOf('window.openMerchantProfileModal');
console.log('scriptIdx:', scriptIdx);

if (modalIdx !== -1) {
  console.log('Modal found at pos:', modalIdx);
}
if (scriptIdx !== -1) {
  console.log('Script found at pos:', scriptIdx);
}

