import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'stitch-designs', 'registered_stores.html');
let html = fs.readFileSync(filePath, 'utf8');

// 1. Add Store Ranking link to Header Nav
const targetNav = `<a href="/registered-stores" class="px-1.5 xl:px-2 py-1 text-xs font-bold text-white bg-indigo-600 rounded-lg shadow-sm flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">storefront</span>
            <span>Registered Store</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-white/20 text-white notranslate" translate="no">12</span>
          </a>`;

const replacementNav = `<a href="/registered-stores" class="px-1.5 xl:px-2 py-1 text-xs font-bold text-white bg-indigo-600 rounded-lg shadow-sm flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-emerald-400 notranslate" translate="no">storefront</span>
            <span>Registered Store</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-white/20 text-white notranslate" translate="no">12</span>
          </a>
          <a href="/store-ranking" class="px-1.5 xl:px-2 py-1 text-xs font-semibold theme-body hover:text-indigo-600 dark:hover:text-white rounded-lg transition-all flex items-center gap-1 whitespace-nowrap">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">leaderboard</span>
            <span>Store Ranking</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 notranslate" translate="no">Top 12</span>
          </a>`;

if (html.includes(targetNav)) {
  html = html.replace(targetNav, replacementNav);
  console.log('✓ Added Store Ranking link to Header Nav in registered_stores.html');
} else {
  console.log('⚠ Target nav in registered_stores.html not found or already added');
}

// 2. In renderStoresDirectory, add onclick to card and stopPropagation to Visit Store buttons
const targetCard = `<div id="dir-card-\${store.id}" class="group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full">`;

const replacementCard = `<div id="dir-card-\${store.id}" onclick="window.openStoreAnalyticsModal('\${store.id}')" class="group rounded-2xl theme-card border-2 border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 bg-white dark:bg-[#111726] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden shrink-0 w-full cursor-pointer">`;

if (html.includes(targetCard)) {
  html = html.replace(targetCard, replacementCard);
  console.log('✓ Added onclick and cursor-pointer to cards in registered_stores.html');
} else {
  console.log('⚠ Target card not found in registered_stores.html');
}

// 3. Top Visit Store button in registered_stores.html
const targetTopVisit = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open \${store.name} in a new tab">`;

const replacementTopVisit = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="visit-store-btn-top inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-600/40 border border-indigo-400/50 backdrop-blur-md transition-all cursor-pointer group/btn shrink-0" title="Open \${store.name} in a new tab">`;

if (html.includes(targetTopVisit)) {
  html = html.replace(targetTopVisit, replacementTopVisit);
  console.log('✓ Added onclick="event.stopPropagation()" to top Visit Store button in registered_stores.html');
}

// 4. Bottom Visit Store button in registered_stores.html
const targetBottomVisit = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open \${store.name} in a new tab">`;

const replacementBottomVisit = `<a href="/store/\${store.slug}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1.5 shrink-0" title="Open \${store.name} in a new tab">`;

if (html.includes(targetBottomVisit)) {
  html = html.replace(targetBottomVisit, replacementBottomVisit);
  console.log('✓ Added onclick="event.stopPropagation()" to bottom Visit Store button in registered_stores.html');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Registered stores update finished.');

