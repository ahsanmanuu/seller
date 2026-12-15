const fs = require('fs');

const files = [
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/theme_studio.html'
];

files.forEach(f => {
  if (!fs.existsSync(f)) {
    console.log(`${f}: MISSING`);
    return;
  }
  const s = fs.readFileSync(f, 'utf8');
  const hasHeader = s.includes('<header');
  const hasFooter = s.includes('<footer');
  const hasSeasonal = s.includes('festive') || s.includes('seasonal');
  const hasFontControls = s.includes('font-scale') || s.includes('font-style') || s.includes('Font Style') || s.includes('openUniversalTypographyModal');
  const headerPreview = (s.match(/<header[\s\S]*?<\/header>/) || ['none'])[0].slice(0, 300);
  const footerPreview = (s.match(/<footer[\s\S]*?<\/footer>/) || ['none'])[0].slice(0, 300);

  console.log(`=== ${f} ===`);
  console.log(`Has Header: ${hasHeader}, Has Footer: ${hasFooter}, Has Seasonal: ${hasSeasonal}, Has Font Controls: ${hasFontControls}`);
  console.log(`Header snippet: ${headerPreview.replace(/\s+/g, ' ')}`);
  console.log(`Footer snippet: ${footerPreview.replace(/\s+/g, ' ')}\n`);
});

