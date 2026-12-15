const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const scriptMatches = [...html.matchAll(/<script[\s\S]*?>([\s\S]*?)<\/script>/gi)];

console.log('Found script tags in seller_dashboard.html:', scriptMatches.length);
let pass = true;
scriptMatches.forEach((m, idx) => {
  const content = m[1];
  if (!content.trim()) return;
  try {
    new vm.Script(content);
    console.log(`Script ${idx + 1} passed syntax check.`);
  } catch (err) {
    console.error(`Script ${idx + 1} failed syntax check:`, err.message);
    pass = false;
  }
});
if (pass) console.log('All scripts in seller_dashboard.html are 100% syntactically valid!');

