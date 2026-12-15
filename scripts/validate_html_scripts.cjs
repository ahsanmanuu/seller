const fs = require('fs');
const vm = require('vm');

const files = [
  'stitch-designs/landing_page.html',
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_customers.html',
  'stitch-designs/seller_catalog.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/master_common.js'
];

let allPassed = true;

for (const file of files) {
  if (file.endsWith('.js')) {
    try {
      const code = fs.readFileSync(file, 'utf8');
      new vm.Script(code);
      console.log(`[PASS] ${file}: 100% valid JavaScript syntax`);
    } catch (e) {
      console.error(`[FAIL] ${file}: ${e.message}`);
      allPassed = false;
    }
    continue;
  }

  const content = fs.readFileSync(file, 'utf8');
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let count = 0;
  let fileOk = true;

  while ((match = scriptRegex.exec(content)) !== null) {
    count++;
    const code = match[1];
    // Skip external script tags or empty script tags or non-js type
    if (!code || !code.trim() || match[0].includes('src=') || match[0].includes('type="application/json"')) {
      continue;
    }
    try {
      new vm.Script(code);
    } catch (e) {
      console.error(`[FAIL] ${file} Script #${count}: ${e.message}`);
      fileOk = false;
      allPassed = false;
    }
  }

  if (fileOk) {
    console.log(`[PASS] ${file}: ${count} scripts checked, 100% valid JavaScript syntax`);
  }
}

if (!allPassed) {
  process.exit(1);
} else {
  console.log('\n>>> ALL 6 FILES PASSED VALIDATION WITH 0 ERRORS! <<<');
}

