const fs = require('fs');
const path = require('path');

const masterScriptPath = path.join(__dirname, 'rebuild_seller_dashboard_master.cjs');
let code = fs.readFileSync(masterScriptPath, 'utf8');

// 1. Add universal_translator.js to <head>
if (!code.includes('universal_translator.js')) {
  code = code.replace(
    '<script src="/static/platform_theme.js"></script>',
    '<script src="/static/platform_theme.js"></script>\n  <script src="/static/universal_translator.js"></script>'
  );
}

// 2. Body class: Add light mode background & text color, seller-dashboard-body
code = code.replaceAll(
  '<body class="bg-[#090d16] text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400">',
  '<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 seller-dashboard-body transition-colors duration-200">'
);

// 3. Aside sidebar
code = code.replaceAll(
  '<aside class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-[#0c101d]/95 backdrop-blur-2xl border-r border-white/[0.08] shadow-2xl z-40 transition-all duration-200">',
  '<aside class="fixed top-0 left-0 h-screen w-64 xl:w-72 flex flex-col bg-white/95 dark:bg-[#0c101d]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] shadow-2xl z-40 transition-colors duration-200">'
);

code = code.replaceAll(
  '<span class="font-display text-base font-extrabold text-white tracking-tight">SellerHub</span>',
  '<span class="font-display text-base font-extrabold text-slate-900 dark:text-white tracking-tight">SellerHub</span>'
);

code = code.replaceAll(
  '<div class="text-[10px] text-slate-400 font-medium">Merchant Cockpit</div>',
  '<div class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Merchant Cockpit</div>'
);

code = code.replaceAll(
  '<div class="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">',
  '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-2.5">'
);

code = code.replaceAll(
  '<div id="sidebar-store-name" class="text-xs font-bold text-white truncate">ArtisanCrafts by Priya</div>',
  '<div id="sidebar-store-name" class="text-xs font-bold text-slate-900 dark:text-white truncate">ArtisanCrafts by Priya</div>'
);

code = code.replaceAll(
  '<div class="grid grid-cols-2 gap-2 pt-1 border-t border-white/5">',
  '<div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-white/5">'
);

code = code.replaceAll(
  '<button onclick="window.openMerchantProfileModal()" class="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">',
  '<button onclick="window.openMerchantProfileModal()" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer">'
);

code = code.replaceAll(
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono px-2">Core Commerce</div>',
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Core Commerce</div>'
);

code = code.replaceAll(
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono px-2">AI Autonomous Swarm</div>',
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">AI Autonomous Swarm</div>'
);

code = code.replaceAll(
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono px-2">Storefront &amp; Design</div>',
  '<div class="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 font-mono px-2">Storefront &amp; Design</div>'
);

// Sidebar inactive links text color
code = code.replaceAll(
  'px-3 py-2 rounded-xl text-slate-300 hover:bg-white/5 hover:text-white transition-all font-medium',
  'px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all font-medium'
);

code = code.replaceAll(
  '<div class="p-3 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 shadow-inner">',
  '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shadow-inner">'
);

code = code.replaceAll(
  '<div class="text-xs font-bold text-white truncate">Priya Sharma</div>\n            <div class="text-[10px] text-slate-400">Store Admin</div>',
  '<div class="text-xs font-bold text-slate-900 dark:text-white truncate">Priya Sharma</div>\n            <div class="text-[10px] text-slate-500 dark:text-slate-400">Store Admin</div>'
);

// 4. Master Header
code = code.replaceAll(
  '<header class="sticky top-0 z-30 bg-[#0c101d]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-sm">',
  '<header class="sticky top-0 z-30 bg-white/95 dark:bg-[#0c101d]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.08] shadow-xs seller-header-nav transition-colors duration-200">'
);

// Header buttons
code = code.replaceAll(
  'rounded-xl text-xs font-semibold bg-white/5 border border-white/10 hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm',
  'rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500/50 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-sm'
);

code = code.replaceAll(
  'rounded-xl text-xs font-mono font-bold bg-white/5 border border-white/10 hover:border-emerald-500/50 hover:bg-emerald-500/10 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0 group',
  'rounded-xl text-xs font-mono font-bold bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0 group'
);

code = code.replaceAll(
  'border-l border-white/10 shrink-0 cursor-pointer group',
  'border-l border-slate-200 dark:border-white/10 shrink-0 cursor-pointer group'
);

// Notifications Popover
code = code.replaceAll(
  '<div id="notifications-popover" class="hidden absolute right-0 top-full mt-2 w-80 sm:w-96 bg-[#0c101d] rounded-2xl border-2 border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150">',
  '<div id="notifications-popover" class="hidden absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl p-4 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-white">'
);

// 5. Telemetry Bar
code = code.replaceAll(
  '<div class="p-3 sm:p-4 rounded-2xl bg-[#0c101e]/85 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col lg:flex-row items-center justify-between gap-3">',
  '<div class="p-3 sm:p-4 rounded-2xl bg-white/95 dark:bg-[#0c101e]/85 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg flex flex-col lg:flex-row items-center justify-between gap-3 text-slate-900 dark:text-white transition-colors duration-200">'
);

code = code.replaceAll(
  'border border-white/10 bg-white/[0.04] text-xs font-medium text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-inner',
  'border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-inner'
);

code = code.replaceAll(
  '<div id="omnibar-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 sm:w-96 bg-[#0c101d] rounded-2xl border-2 border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">',
  '<div id="omnibar-dropdown" class="hidden absolute top-full left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0c101d] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-white">'
);

code = code.replaceAll(
  '<div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 shadow-xs">',
  '<div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-xs text-slate-900 dark:text-white">'
);

code = code.replaceAll(
  '<div id="telemetry-location-capsule" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 hover:border-emerald-500/40 transition-all shadow-xs cursor-pointer group" onclick="window.refreshLiveLocation()" title="Click to re-verify live GPS coordinates">',
  '<div id="telemetry-location-capsule" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-emerald-500/40 transition-all shadow-xs cursor-pointer group" onclick="window.refreshLiveLocation()" title="Click to re-verify live GPS coordinates">'
);

// 6. Operations Banner
code = code.replaceAll(
  'p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/20 via-surface-container/60 to-surface-container/40 border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm',
  'p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-slate-50 to-white dark:from-emerald-950/20 dark:via-surface-container/60 dark:to-surface-container/40 border border-slate-200 dark:border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm text-slate-900 dark:text-white'
);

code = code.replaceAll(
  '<h2 class="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">',
  '<h2 class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">'
);

code = code.replaceAll(
  '<p class="text-xs text-slate-400 mt-1">',
  '<p class="text-xs text-slate-600 dark:text-slate-400 mt-1">'
);

// 7. Post-Purchase Fulfillment Cards (Delivered, Warranty, Service)
code = code.replaceAll(
  '<h2 class="text-sm sm:text-base font-bold text-white tracking-tight">Post-Purchase Fulfillment &amp; Warranty Vault</h2>',
  '<h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Post-Purchase Fulfillment &amp; Warranty Vault</h2>'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-emerald-500/30 hover:border-emerald-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-emerald-500/30 hover:border-emerald-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-purple-500/30 hover:border-purple-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-purple-500/30 hover:border-purple-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

// Numbers in fulfillment cards
code = code.replaceAll(
  '<div class="text-3xl font-black font-display text-white tracking-tight" id="op-delivered-count">',
  '<div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-delivered-count">'
);

code = code.replaceAll(
  '<div class="text-3xl font-black font-display text-white tracking-tight" id="op-warranty-count">',
  '<div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-warranty-count">'
);

code = code.replaceAll(
  '<div class="text-3xl font-black font-display text-white tracking-tight" id="op-service-count">',
  '<div class="text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-service-count">'
);

// 8. Operational Reliability Cards (RTO, Tickets, Complaints, Velocity)
code = code.replaceAll(
  '<h2 class="text-sm sm:text-base font-bold text-white tracking-tight">Operational Reliability &amp; Service Health</h2>',
  '<h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">Operational Reliability &amp; Service Health</h2>'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-amber-500/30 hover:border-amber-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-amber-500/30 hover:border-amber-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-indigo-500/30 hover:border-indigo-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-rose-500/30 hover:border-rose-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-rose-500/30 hover:border-rose-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

code = code.replaceAll(
  '<div class="p-5 rounded-2xl bg-[#121722] border-2 border-teal-500/30 hover:border-teal-500 transition-all shadow-md group flex flex-col justify-between space-y-3 cursor-pointer"',
  '<div class="p-5 rounded-2xl bg-white dark:bg-[#121722] border-2 border-teal-500/30 hover:border-teal-500 transition-all shadow-sm dark:shadow-md group flex flex-col justify-between space-y-3 cursor-pointer text-slate-900 dark:text-white"'
);

// Numbers in operational cards
code = code.replaceAll(
  '<div class="text-2xl sm:text-3xl font-black font-display text-white tracking-tight" id="op-rto-count">',
  '<div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-rto-count">'
);

code = code.replaceAll(
  '<div class="text-2xl sm:text-3xl font-black font-display text-white tracking-tight" id="op-tickets-count">',
  '<div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-tickets-count">'
);

code = code.replaceAll(
  '<div class="text-2xl sm:text-3xl font-black font-display text-white tracking-tight" id="op-complaints-count">',
  '<div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-complaints-count">'
);

code = code.replaceAll(
  '<div class="text-2xl sm:text-3xl font-black font-display text-white tracking-tight" id="op-velocity-sales">',
  '<div class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight" id="op-velocity-sales">'
);

// Card dividers
code = code.replaceAll(
  'pt-2.5 border-t border-white/5 flex items-center justify-between text-xs font-mono text-slate-400',
  'pt-2.5 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400'
);

code = code.replaceAll(
  'mt-2 pt-2 border-t border-white/5 flex items-center justify-between text-xs font-mono text-slate-400',
  'mt-2 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400'
);

// 9. Orders Table
code = code.replaceAll(
  '<div class="rounded-2xl border border-white/10 bg-[#0c101d] overflow-hidden shadow-xl">',
  '<div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0c101d] overflow-hidden shadow-sm dark:shadow-xl text-slate-900 dark:text-white">'
);

code = code.replaceAll(
  '<thead class="bg-white/[0.02] border-b border-white/10 text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold">',
  '<thead class="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10 text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">'
);

code = code.replaceAll(
  'class="order-table-row border-b border-white/5 hover:bg-emerald-500/[0.06] dark:hover:bg-white/[0.04] transition-colors',
  'class="order-table-row border-b border-slate-100 dark:border-white/5 hover:bg-emerald-500/[0.04] dark:hover:bg-emerald-500/[0.06] transition-colors'
);

// Customer names and item summaries in table
code = code.replaceAll(
  '<strong class="block text-white font-bold text-xs truncate">',
  '<strong class="block text-slate-900 dark:text-white font-bold text-xs truncate">'
);

code = code.replaceAll(
  '<span class="font-bold text-slate-200 block truncate">',
  '<span class="font-bold text-slate-800 dark:text-slate-200 block truncate">'
);

// State filter option elements background in dark mode
code = code.replaceAll(
  'class="bg-[#0c101d] text-white"',
  'class="bg-white dark:bg-[#0c101d] text-slate-900 dark:text-white"'
);

fs.writeFileSync(masterScriptPath, code, 'utf8');
console.log('Successfully updated rebuild_seller_dashboard_master.cjs with comprehensive light & dark theme styling!');
