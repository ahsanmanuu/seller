function getSidebarHtml(activeTab) {
  const isDash = activeTab === 'dashboard';
  const isOrders = activeTab === 'orders';
  const isCustomers = activeTab === 'customers';
  const isCatalog = activeTab === 'catalog';
  const isThemes = activeTab === 'themes';
  const isTypo = activeTab === 'typography';

  return `
<aside class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] shadow-2xl z-40 transition-colors duration-200">
  <div class="h-full flex flex-col justify-between p-4 z-40 custom-scroll overflow-y-auto space-y-4">
    
    <!-- Brand & Active Merchant Card -->
    <div class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <a href="/seller" class="flex items-center gap-2.5 group cursor-pointer">
          <img alt="Sellerz Logo" class="h-9 w-auto max-w-[170px] object-contain transition-transform group-hover:scale-105" src="/static/sellerz-logo.jpeg">
          <div>
            <span class="font-display text-base font-extrabold text-slate-900 dark:text-white tracking-tight">SellerHub</span>
            <div class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Merchant Cockpit</div>
          </div>
        </a>
        <div class="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span class="text-[10px] font-mono text-emerald-400 font-bold">LIVE</span>
        </div>
      </div>

      <!-- Active Store Identity Card -->
      <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-lg shrink-0">
            🏺
          </div>
          <div class="min-w-0 flex-1">
            <div id="sidebar-store-name" class="text-xs font-bold text-slate-900 dark:text-white truncate">ArtisanCrafts by Priya</div>
            <div class="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Verified D2C Store</span>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-white/5">
          <a href="/store/artisancrafts" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold flex items-center justify-center gap-1 transition-all">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">visibility</span>
            <span>See Store</span>
          </a>
          <button onclick="window.openMerchantProfileModal()" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-xs notranslate" translate="no">badge</span>
            <span>KYC Auth</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Categorized Navigation Links -->
    <nav class="space-y-4 flex-1 text-xs">
      <!-- Core Commerce -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Core Commerce</div>
        <a href="/seller" class="flex items-center justify-between px-3 py-2 rounded-xl ${isDash ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">dashboard</span>
            <span>Dashboard</span>
          </div>
          ${isDash ? '<span class="w-2 h-2 rounded-full bg-emerald-500"></span>' : ''}
        </a>
        <a href="/seller/orders" class="flex items-center justify-between px-3 py-2 rounded-xl ${isOrders ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">local_shipping</span>
            <span>Orders</span>
          </div>
          <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">14 Live</span>
        </a>
        <a href="/seller/customers" class="flex items-center justify-between px-3 py-2 rounded-xl ${isCustomers ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">group</span>
            <span>Customers</span>
          </div>
          <span class="text-[10px] font-mono text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded border border-cyan-500/20">3 Live</span>
        </a>
        <a href="/seller/catalog" class="flex items-center justify-between px-3 py-2 rounded-xl ${isCatalog ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">inventory_2</span>
            <span>Products &amp; Catalog</span>
          </div>
          <span class="text-[10px] font-mono text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-bold">18 SKU</span>
        </a>
      </div>

      <!-- Autonomous AI Swarm -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">AI Autonomous Swarm</div>
        <a href="/studio" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-purple-400 notranslate" translate="no">smart_toy</span>
            <span>Multi-Agent Studio</span>
          </div>
          <span class="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
        </a>
        <a href="/store-ranking" class="flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base text-amber-400 notranslate" translate="no">leaderboard</span>
            <span>Store Leaderboard</span>
          </div>
          <span class="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">#1 Top</span>
        </a>
      </div>

      <!-- Design & Styling -->
      <div class="space-y-1">
        <div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Storefront &amp; Design</div>
        <a href="/seller/themes" class="flex items-center justify-between px-3 py-2 rounded-xl ${isThemes ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">palette</span>
            <span>20-Themes Studio</span>
          </div>
          <span class="text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10">20 Themes</span>
        </a>
        <a href="/seller/typography" class="flex items-center justify-between px-3 py-2 rounded-xl ${isTypo ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'}">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-base notranslate" translate="no">format_size</span>
            <span>Fonts &amp; Appearance</span>
          </div>
          ${isTypo ? '<span class="w-2 h-2 rounded-full bg-emerald-500"></span>' : ''}
        </a>
      </div>
    </nav>

    <!-- Sidebar Bottom: Store Health Meter & Merchant Profile Tile -->
    <div class="pt-3 border-t border-slate-200 dark:border-white/5 space-y-3">
      <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-1.5">
        <div class="flex items-center justify-between text-[11px] font-mono">
          <span class="text-slate-400">Store Health</span>
          <span class="text-emerald-400 font-bold">99.4% SLA</span>
        </div>
        <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div class="w-[99.4%] h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"></div>
        </div>
      </div>

      <div onclick="window.openMerchantProfileModal()" class="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 flex items-center justify-between transition-all cursor-pointer group">
        <div class="flex items-center gap-2.5">
          <img id="sidebar-avatar-img" alt="Priya profile" class="w-8 h-8 rounded-full border border-emerald-500/60 object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAMbP1LK4X8q4vybo4RUr7mgajjFsUIscUUfHfrFWyXksTjcqNCMyac4mRR4ohR1qUQ61po5XWAhnbjLhiVD3g9BlGMpCDVU7vt2H1tszbF2blEkG1xuS9ovGPqRc1R5qZRFSOlLe94M6wSyhUXCovhz0NANP6mWfl8xefNwrxgPyybszub8cfK-rkUD3NK7_sTbxNB4_MZicXLjkAX7FYLzvtJRqfL0T_247BlsMnsn6vtbldcTOWRlyPA-Qmlte-LNFutemRAVmA"/>
          <div class="min-w-0">
            <div class="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-400 transition-colors truncate">Priya Sharma</div>
            <div class="text-[10px] text-slate-400 font-mono">Store Admin</div>
          </div>
        </div>
        <span class="material-symbols-outlined text-sm text-slate-400 group-hover:text-emerald-400 notranslate" translate="no">manage_accounts</span>
      </div>
    </div>

  </div>
</aside>
`;
}

module.exports = { getSidebarHtml };

