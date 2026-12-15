const fs = require('fs');

const publicFiles = [
  'stitch-designs/landing_page.html',
  'stitch-designs/exclusive_features.html',
  'stitch-designs/registered_stores.html',
  'stitch-designs/themes_showcase.html'
];

const forbiddenHrefs = [
  'href="/store-ranking"',
  'href="http://localhost:3000/store-ranking"',
  'href="/seller"',
  'href="http://localhost:3000/seller"',
  'href="/seller/orders"',
  'href="http://localhost:3000/seller/orders"',
  'href="/seller/customers"',
  'href="http://localhost:3000/seller/customers"',
  'href="/seller/catalog"',
  'href="http://localhost:3000/seller/catalog"',
  'href="/seller/typography"',
  'href="http://localhost:3000/seller/typography"',
  'href="/seller/themes"',
  'href="http://localhost:3000/seller/themes"',
  'href="/studio"',
  'href="http://localhost:3000/studio"',
  'href="/admin"',
  'href="http://localhost:3000/admin"',
  'href="/api/free-resources"',
  'href="http://localhost:3000/api/free-resources"'
];

let allPassed = true;

for (const file of publicFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const footerStart = content.indexOf('<footer');
  const footerEnd = content.indexOf('</footer>') + 9;
  if (footerStart === -1 || footerEnd <= 9) {
    console.error(`[ERROR] No valid footer found in ${file}`);
    allPassed = false;
    continue;
  }
  const footerHtml = content.slice(footerStart, footerEnd);
  
  console.log(`\n--- Auditing Footer of ${file} ---`);
  let hasForbidden = false;
  for (const href of forbiddenHrefs) {
    if (footerHtml.includes(href)) {
      console.error(`[FAIL] Found forbidden anchor "${href}" in footer of ${file}`);
      hasForbidden = true;
      allPassed = false;
    }
  }
  if (!hasForbidden) {
    console.log(`[PASS] 0 restricted seller/admin links in footer of ${file}`);
  }
}

if (allPassed) {
  console.log('\n>>> ALL 4 PUBLIC FOOTERS ARE 100% CLEAN OF RESTRICTED LINKS! <<<');
} else {
  console.error('\n>>> SOME FOOTERS FAILED AUDIT! <<<');
}
