const fs = require('fs');
const path = require('path');

const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html'));

files.forEach(f => {
  const filePath = path.join('stitch-designs', f);
  let html = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  // 1. Update master-header-capsule nav class
  html = html.replace(
    /<nav class="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-black\/\[0\.03\] dark:bg-white\/\[0\.04\] p-1 rounded-xl border border-black\/\[0\.06\] dark:border-white\/\[0\.06\] flex-nowrap shrink-0">/g,
    '<nav class="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-black/[0.03] dark:bg-white/[0.04] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex-nowrap shrink min-w-0">'
  );

  // 2. Hide secondary links AI Studio and SuperAdmin on lg (1024-1280px) to give long language words room to breathe
  html = html.replace(
    /<a href="\/studio" class="px-1\.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">/g,
    '<a href="/studio" class="hidden xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all items-center gap-1 whitespace-nowrap shrink-0">'
  );
  html = html.replace(
    /<a href="\/admin" class="px-1\.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">/g,
    '<a href="/admin" class="hidden xl:flex px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all items-center gap-1 whitespace-nowrap shrink-0">'
  );

  // 3. Update header-lang-label max-w
  html = html.replace(
    /<span id="header-lang-label" class="inline-block max-w-\[65px\] truncate align-middle">/g,
    '<span id="header-lang-label" class="inline-block max-w-[85px] sm:max-w-[100px] xl:max-w-[120px] truncate align-middle">'
  );

  // 4. Update header-action-cluster with ml-auto
  html = html.replace(
    /<div class="header-action-cluster flex items-center gap-1\.5 shrink-0 flex-nowrap">/g,
    '<div class="header-action-cluster flex items-center gap-1 sm:gap-1.5 shrink-0 flex-nowrap ml-auto">'
  );

  // 5. Ensure Carbon Velocity Runner price has whitespace-nowrap shrink-0
  if (html.includes('Carbon Velocity Runner</h3>')) {
    html = html.replace(
      /<div class="flex items-center justify-between">\s*<h3 class="font-display font-bold theme-heading text-lg">Carbon Velocity Runner<\/h3>\s*<span class="currency-price text-xl font-bold text-emerald-600 dark:text-emerald-400 font-display"/g,
      '<div class="flex items-center justify-between gap-3"><h3 class="font-display font-bold theme-heading text-base sm:text-lg min-w-0 break-words">Carbon Velocity Runner</h3><span class="currency-price text-xl font-bold text-emerald-600 dark:text-emerald-400 font-display whitespace-nowrap shrink-0"'
    );
  }

  fs.writeFileSync(filePath, html, 'utf8');
  console.log('Processed:', f);
});
console.log('All views successfully updated with anti-overflow headers!');

