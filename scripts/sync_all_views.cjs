const fs = require('fs');
const path = require('path');

const OLD_LOGO_URL = 'https://lh3.googleusercontent.com/aida/AEtjO1V0Qhz8A_1yUjvbSySBK--8WDP-Zu9J7Z43W0KkOxPRyfyDBvurjjOLEXcjw6aYhYUwAn5iJkK9aLIXVWMYil2efv7Wii89wu18F6lY8elQ3zuVuh0U3EaozG-vFxPM_-Ye7PrcMCOy4keiMdczzkO6fGRQoCT1jX0NxbIErkWgaKyZ0bFRJk2SNDMsII-jH0pYYKJ1Ttp6O3WxMypJgZ0ZF4AHOdMZaUGjDj_Jng';

const files = fs.readdirSync('stitch-designs').filter(f => f.endsWith('.html'));

files.forEach(f => {
  const filePath = path.join('stitch-designs', f);
  let html = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  // 1. Replace Old Logo
  if (html.includes(OLD_LOGO_URL)) {
    html = html.split(OLD_LOGO_URL).join('/static/sellerz-logo.jpeg');
    changed = true;
  }
  if (html.includes('class="h-8 w-auto object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg"')) {
    html = html.replace('class="h-8 w-auto object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg"', 'class="h-9 w-auto max-w-[170px] object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg"');
    changed = true;
  }
  if (html.includes('class="h-8 w-auto object-contain" src="/static/sellerz-logo.jpeg"')) {
    html = html.replace('class="h-8 w-auto object-contain" src="/static/sellerz-logo.jpeg"', 'class="h-9 w-auto max-w-[170px] object-contain" src="/static/sellerz-logo.jpeg"');
    changed = true;
  }

  // 2. Replace Header Nav Live Store Link
  const targetHeaderLink = `<a href="/store/artisancrafts" target="_blank" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >open_in_new</span>
            <span>Live Store</span>
          </a>`;

  const newHeaderBtn = `<button onclick="window.openLiveStoresModal()" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >storefront</span>
            <span>Live Store</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 notranslate" translate="no" >6</span>
          </button>`;

  if (html.includes(targetHeaderLink)) {
    html = html.replace(targetHeaderLink, newHeaderBtn);
    changed = true;
  } else {
    // Regex fallback for header live store link
    const regexHeader = /<a\s+href="\/store\/artisancrafts"[^>]*>[\s\S]*?<span>Live Store<\/span>[\s\S]*?<\/a>/i;
    // Check if it's inside nav
    const navMatch = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/);
    if (navMatch && navMatch[1].includes('/store/artisancrafts')) {
      const replacedNav = navMatch[1].replace(regexHeader, newHeaderBtn);
      html = html.replace(navMatch[1], replacedNav);
      changed = true;
    }
  }

  // 3. Replace Mobile Nav Drawer Live Store Link
  const targetMobileLink = `<a href="/store/artisancrafts" target="_blank" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >open_in_new</span>
          <span>Live Store</span>
        </a>`;

  const newMobileBtn = `<button onclick="window.toggleMobileNav(); window.openLiveStoresModal();" class="w-full text-left px-3 py-2 text-xs font-semibold theme-body hover:text-indigo-500 rounded-lg flex items-center justify-between cursor-pointer">
          <span class="flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm text-emerald-500 notranslate" translate="no" >storefront</span>
            <span>Live Stores & Templates</span>
          </span>
          <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 notranslate" translate="no">6 Live</span>
        </button>`;

  if (html.includes(targetMobileLink)) {
    html = html.replace(targetMobileLink, newMobileBtn);
    changed = true;
  } else {
    const drawerMatch = html.match(/<div\s+id="mobile-nav-drawer"[^>]*>([\s\S]*?)<\/div>/);
    if (drawerMatch && drawerMatch[1].includes('/store/artisancrafts')) {
      const replacedDrawer = drawerMatch[1].replace(/<a\s+href="\/store\/artisancrafts"[^>]*>[\s\S]*?<span>Live Store<\/span>[\s\S]*?<\/a>/i, newMobileBtn);
      html = html.replace(drawerMatch[1], replacedDrawer);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`Updated: ${f}`);
  }
});
console.log('Synchronization complete!');

