const fs = require('fs');

const d = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

const scriptTags = d.match(/<script[\s\S]*?<\/script>/gi);
console.log('Total script tags:', scriptTags.length);

scriptTags.forEach((s, idx) => {
  const isInline = !s.includes('src=');
  const preview = s.slice(0, 100).replace(/\n/g, ' ');
  console.log(`Script ${idx} (len ${s.length}, inline: ${isInline}): ${preview}...`);
});

