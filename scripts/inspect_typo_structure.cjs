const fs = require('fs');

const typo = fs.readFileSync('stitch-designs/seller_typography.html', 'utf8');

// Find where the old aside starts and ends
const asideStart = typo.indexOf('<aside');
const asideEnd = typo.indexOf('</aside>');
console.log('Typo aside:', asideStart, asideEnd);

// Find where main starts and ends
const mainStart = typo.indexOf('<main');
const mainEnd = typo.indexOf('</main>');
console.log('Typo main:', mainStart, mainEnd);

// Find scripts after main
const afterMain = typo.slice(mainEnd + 7);
console.log('After main length:', afterMain.length);
console.log('Scripts after main:');
const scriptMatches = afterMain.match(/<script[\s\S]*?<\/script>/gi);
if (scriptMatches) {
  scriptMatches.forEach((s, idx) => {
    console.log(`Script ${idx} len: ${s.length}, preview: ${s.slice(0, 100).replace(/\n/g, ' ')}`);
  });
}

