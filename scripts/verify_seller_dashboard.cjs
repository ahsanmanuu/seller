const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '../stitch-designs/seller_dashboard.html'), 'utf8');

// Check header content
const headerMatch = html.match(/<!-- MASTER PRO MERCHANT COCKPIT HEADER -->[\s\S]*?<\/header>/);
if (!headerMatch) {
  console.error('FAIL: MASTER PRO MERCHANT COCKPIT HEADER not found!');
  process.exit(1);
}
const headerHtml = headerMatch[0];
console.log('✓ Found MASTER PRO MERCHANT COCKPIT HEADER (length:', headerHtml.length, ')');

// Check absence of marketing links in header
const unwanted = [
  '<span>Home</span>',
  '<span>Features</span>',
  '<span>Themes</span>',
  '<span>Registered Store</span>',
  '<span>Seller Portal</span>',
  '<span>AI Studio</span>',
  '<span>SuperAdmin</span>',
  '<span>Calculator</span>',
  '<span>Pricing</span>'
];

let allAbsent = true;
unwanted.forEach(u => {
  if (headerHtml.includes(u)) {
    console.error('FAIL: Header still contains unwanted link:', u);
    allAbsent = false;
  }
});
if (allAbsent) {
  console.log('✓ All marketing links successfully removed from Header!');
}

// Check presence of Pro Cockpit features
const proFeatures = [
  { name: 'Active Store Selector', check: headerHtml.includes('active-store-selector-btn') },
  { name: 'Store Switcher Dropdown', check: headerHtml.includes('store-switcher-dropdown') },
  { name: 'Visit Live Store Button', check: headerHtml.includes('header-visit-store-btn') },
  { name: 'Omnibar Command Search (⌘K)', check: headerHtml.includes('omnibar-input') },
  { name: 'Font Type & Scale Controller Button', check: headerHtml.includes('font-controller-btn') },
  { name: 'Live Notifications Popover', check: headerHtml.includes('seller-notifications-btn') },
  { name: 'Pro Sidebar Navigation', check: html.includes('PRO MODERN COCKPIT SIDEBAR') },
  { name: 'Typography Quick Panel', check: html.includes('typography-quick-panel') },
  { name: 'Real-time Typography Engine Script', check: html.includes('saveTypographySilently') }
];

proFeatures.forEach(f => {
  if (f.check) {
    console.log(`✓ ${f.name} present`);
  } else {
    console.error(`FAIL: ${f.name} is missing!`);
    process.exit(1);
  }
});

console.log('All seller dashboard checks passed!');

