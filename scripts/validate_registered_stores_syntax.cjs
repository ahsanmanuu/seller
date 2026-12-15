const fs = require('fs');

const content = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
const scriptRegex = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
let match;
let count = 0;
while ((match = scriptRegex.exec(content)) !== null) {
  count++;
  const js = match[1];
  try {
    new Function(js);
    console.log(`[PASS] Script #${count} syntax valid (${js.length} chars)`);
  } catch (err) {
    console.error(`[FAIL] Script #${count} syntax error:`, err.message);
    const lines = js.split('\n');
    lines.slice(0, 30).forEach((l, i) => console.log(i + 1 + ': ' + l));
  }
}
console.log(`Total inline scripts checked: ${count}`);

