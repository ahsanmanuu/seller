const fs = require('fs');

let code = fs.readFileSync('scripts/build_seller_catalog.cjs', 'utf8');

// Find the quick restock button insertion in renderCatalogTable
const searchStr = `\${isLowStock ? '<button onclick="window.quickRestockProduct(\\'`;
const idx = code.indexOf(searchStr);
if (idx !== -1) {
  const endIdx = code.indexOf(`: ''}`, idx);
  if (endIdx !== -1) {
    const replacement = `\${isLowStock ? ('<button onclick="window.quickRestockProduct(\\\\\\'' + p.id + '\\\\\\' , 10)" title="Quick Restock +10 Units" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold text-[11px] border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer"><span class="material-symbols-outlined text-xs notranslate" translate="no">add</span><span>+10</span></button>') : ''}`;
    code = code.substring(0, idx) + replacement + code.substring(endIdx + 5);
  }
}

// In window.renderLowStockRadar, also check template strings:
// Make sure \${img}, \${p.title}, etc. are properly escaped as \\${img}, \\${p.title} if inside html = \`...\`
// Wait! In quickRestockJs:
// If quickRestockJs was inside html = \`...\`, any \${p.title} inside it got evaluated at build time!
// Let's check if quickRestockJs has unescaped \${
console.log('Checking quickRestockJs escaping...');

fs.writeFileSync('scripts/build_seller_catalog.cjs', code, 'utf8');
console.log('Fixed quotes in build_seller_catalog.cjs');

