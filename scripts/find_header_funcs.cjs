const fs = require('fs');
const s = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const funcs = [
  'toggleNotificationsPopover',
  'openSeasonalFestivalModal',
  'openNetworkDiagnosticsModal',
  'openTypographyStudioModal',
  'openLanguageModal',
  'openRegionModal',
  'toggleDarkMode',
  'openMerchantProfileModal',
  'changeGlobalFontStyle',
  'changeGlobalFontScale'
];

funcs.forEach(fn => {
  const idx = s.indexOf(fn);
  console.log(`${fn}: index ${idx}`);
});

