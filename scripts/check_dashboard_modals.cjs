const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const modals = [
  'merchant-profile-modal',
  'universal-typography-modal',
  'seasonal-festival-modal',
  'currency-modal',
  'seller-notifications-popover'
];

modals.forEach(m => {
  const has = s.includes(`id="${m}"`);
  console.log(`Modal ${m}: ${has}`);
});

