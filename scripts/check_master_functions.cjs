const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const functions = [
  'openMerchantProfileModal',
  'closeMerchantProfileModal',
  'openTypographyStudio',
  'closeTypographyStudio',
  'openSeasonalFestivalModal',
  'closeSeasonalFestivalModal',
  'openRegionModal',
  'closeRegionModal',
  'openNetworkModal',
  'closeNetworkModal',
  'toggleNotificationsPopover',
  'applyFontScale',
  'applyFontStyle'
];

functions.forEach(fn => {
  const has = d.includes(fn);
  console.log(fn, has ? 'FOUND' : 'MISSING');
});

