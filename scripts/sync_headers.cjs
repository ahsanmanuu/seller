const fs = require('fs');
const path = require('path');

const files = [
  'stitch-designs/exclusive_features.html',
  'stitch-designs/themes_showcase.html',
  'stitch-designs/storefront_home.html',
  'stitch-designs/product_detail_page.html',
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/theme_studio.html',
  'stitch-designs/superadmin_console.html',
  'stitch-designs/multi_agent_studio.html'
];

let totalModified = 0;

files.forEach(relPath => {
  const filePath = path.resolve(relPath);
  if (!fs.existsSync(filePath)) return;

  let html = fs.readFileSync(filePath, 'utf8');
  let originalHtml = html;

  // 1. Mobile responsive logo text & v2.5 badge
  html = html.replace(
    /<span class="font-display text-xl font-bold theme-heading tracking-tight">SellerHub<\/span>/g,
    '<span class="hidden sm:inline-block font-display text-xl font-bold theme-heading tracking-tight">SellerHub</span>'
  );
  html = html.replace(
    /<span class="px-2 py-0\.5 rounded-full text-\[10px\] font-bold bg-indigo-500\/15 text-indigo-500 border border-indigo-500\/30 uppercase tracking-wide notranslate" translate="no"\s*>v2\.5<\/span>/g,
    '<span class="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 uppercase tracking-wide notranslate" translate="no" >v2.5</span>'
  );
  html = html.replace(
    /<span class="px-2 py-0\.5 rounded-full text-\[10px\] font-bold bg-indigo-500\/20 text-indigo-400 border border-indigo-500\/40 uppercase tracking-wide notranslate" translate="no"\s*>v2\.5<\/span>/g,
    '<span class="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 uppercase tracking-wide notranslate" translate="no" >v2.5</span>'
  );

  // 2. Add id="lang-expand-icon" inside #lang-btn
  html = html.replace(
    /<span class="material-symbols-outlined text-xs theme-muted notranslate" translate="no"\s*>expand_more<\/span>/g,
    '<span id="lang-expand-icon" class="material-symbols-outlined text-xs theme-muted notranslate" translate="no" >expand_more</span>'
  );

  // 3. Add id="header-signin-btn"
  html = html.replace(
    /<button onclick="window\.toggleAuthModal\('seller'\)" class="hidden 2xl:inline-block/g,
    '<button onclick="window.toggleAuthModal(\'seller\')" id="header-signin-btn" class="hidden 2xl:inline-block'
  );

  // 4. Add id="header-cta-btn" on Start Free Trial CTA
  html = html.replace(
    /<button onclick="window\.toggleAuthModal\('seller'\)" class="flex items-center gap-1\.5 px-3\.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600/g,
    '<button onclick="window.toggleAuthModal(\'seller\')" id="header-cta-btn" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600'
  );

  // 5. Add id="mobile-menu-btn"
  html = html.replace(
    /<button onclick="window\.toggleMobileNav\(\)" aria-label="Toggle Navigation Menu" class="lg:hidden/g,
    '<button onclick="window.toggleMobileNav()" id="mobile-menu-btn" aria-label="Toggle Navigation Menu" class="lg:hidden'
  );

  if (html !== originalHtml) {
    fs.writeFileSync(filePath, html, 'utf8');
    totalModified++;
    console.log(`Synced responsive IDs for: ${relPath}`);
  }
});

console.log(`Updated ${totalModified} files.`);
