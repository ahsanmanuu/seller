const fs = require('fs');

const publicFiles = [
  'stitch-designs/landing_page.html',
  'stitch-designs/exclusive_features.html',
  'stitch-designs/registered_stores.html',
  'stitch-designs/themes_showcase.html'
];

const requiredHeaderLabels = [
  'Home Overview',
  'Exclusive Features',
  'Themes Gallery',
  'Fee Calculator',
  'Pricing Plans',
  'FAQ & Guides'
];

for (const file of publicFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const headerStart = content.indexOf('<header');
  const headerEnd = content.indexOf('</header>') + 9;
  const headerHtml = content.slice(headerStart, headerEnd);
  
  console.log(`\n--- Auditing Header of ${file} ---`);
  for (const label of requiredHeaderLabels) {
    const present = headerHtml.includes(label);
    console.log(`[${present ? 'PASS' : 'FAIL'}] Header contains "${label}"`);
  }
}

