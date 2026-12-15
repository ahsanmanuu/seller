const fs = require('fs');

const pages = ['seller_dashboard.html', 'seller_orders.html', 'seller_typography.html', 'theme_studio.html'];

pages.forEach(f => {
  const p = 'stitch-designs/' + f;
  if (!fs.existsSync(p)) {
    console.log(f, 'DOES NOT EXIST');
    return;
  }
  const c = fs.readFileSync(p, 'utf8');
  const hasFooter = c.includes('seller-cockpit-footer');
  const hasMasterHeader = c.includes('Live Location (Free API)') || c.includes('Darbhanga, Bihar') || c.includes('5G SA-Band') || c.includes('5G / Ping');
  const hasMerchantModal = c.includes('merchant-profile-modal');
  const hasTypoModal = c.includes('typography-studio-modal');
  const hasSeasonalModal = c.includes('seasonal-festival-modal');
  console.log(f, {
    size: c.length,
    hasFooter,
    hasMasterHeader,
    hasMerchantModal,
    hasTypoModal,
    hasSeasonalModal
  });
});

