const fs = require('fs');

const files = [
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_dashboard.html'
];

files.forEach(f => {
  const c = fs.readFileSync(f, 'utf8');
  console.log('=== Checking buttons in', f, '===');
  const btnMatches = c.match(/<button[^>]*class="[^"]*"[^>]*>/gi) || [];
  console.log('Total button tags:', btnMatches.length);
  btnMatches.forEach((btn, idx) => {
    // Check if button has dark bg without dark: prefix, e.g. bg-slate-900 or bg-black or bg-slate-800
    if (/class="[^"]*(bg-slate-900|bg-slate-800|bg-slate-950|bg-black)[^"]*"/i.test(btn) && !/dark:bg-/i.test(btn)) {
      console.log(`  [Dark in Light!] ${btn.slice(0, 120)}...`);
    }
    // Check if button has text-white without dark: or without bright bg
    if (/class="[^"]*text-white[^"]*"/i.test(btn) && !/bg-(emerald|indigo|purple|blue|rose|amber|red|green)/i.test(btn) && !/dark:text-white/i.test(btn)) {
      console.log(`  [text-white in Light without color bg!] ${btn.slice(0, 120)}...`);
    }
  });
});

