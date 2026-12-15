const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');
const svgMatches = d.match(/<svg[\s\S]*?<\/svg>/gi) || [];
console.log('seller_dashboard.html total SVGs:', svgMatches.length);

svgMatches.forEach((s, idx) => {
  if (s.includes('polyline') || s.includes('path') && s.length > 200) {
    console.log(`SVG ${idx} length: ${s.length}, snippet:`, s.slice(0, 150).replace(/\n/g, ' '));
  }
});

