const fs = require('fs');

const files = [
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/theme_studio.html'
];

files.forEach(f => {
  if (!fs.existsSync(f)) return;
  const c = fs.readFileSync(f, 'utf8');
  console.log(`=== File: ${f} ===`);
  const selects = c.match(/<select[\s\S]*?<\/select>/gi) || [];
  console.log(`Found ${selects.length} <select> tags:`);
  selects.forEach((s, idx) => {
    const id = s.match(/id="([^"]+)"/);
    const cls = s.match(/class="([^"]+)"/);
    console.log(`  [${idx}] id="${id ? id[1] : 'none'}" class="${cls ? cls[1] : 'none'}"`);
  });

  // Also check custom dropdowns
  const dropdowns = c.match(/id="[^"]*(dropdown|menu|popover)[^"]*"/gi) || [];
  console.log(`  Dropdown/popover IDs:`, dropdowns);
});

