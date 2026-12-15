const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'build_seller_customers.cjs');
let code = fs.readFileSync(targetFile, 'utf8');

// 1. Fix header placement: wrap body content in ml-64 flex column
const oldBodyStart = `<body class="bg-slate-50 dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans antialiased transition-colors duration-200">

  <!-- MASTER HEADER (Identical to Dashboard & Orders) -->
  \${masterHeader}

  <!-- SIDEBAR NAVIGATION -->
  \${sidebarHtml}

  <!-- MAIN COCKPIT WORKSPACE (OFFSET FOR SIDEBAR) -->
  <main class="xl:pl-72 pl-64 pt-20 pb-24 min-h-screen">
    <div class="px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] mx-auto space-y-6">`;

const newBodyStart = `<body class="bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased min-h-screen flex overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-400 transition-colors duration-200">

  <!-- SIDEBAR NAVIGATION (Fixed Left z-40) -->
  \${sidebarHtml}

  <!-- MAIN CONTENT CONTAINER (Offset by Sidebar Width ml-64 xl:ml-72) -->
  <div class="ml-64 xl:ml-72 flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">

    <!-- MASTER HEADER CAPSULE (Starts at x=256px, NEVER behind sidebar) -->
    \${masterHeader}

    <main class="flex-1 p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto w-full">
      <div class="space-y-4">`;

if (code.includes(oldBodyStart)) {
  code = code.replace(oldBodyStart, newBodyStart);
}

// Fix main closing tag
const oldMainClose = `    </div>
  </main>`;
const newMainClose = `      </div>
    </main>
  </div>`;
if (code.includes(oldMainClose)) {
  code = code.replace(oldMainClose, newMainClose);
}

// 2. Add Export Selected vs All functions
const customerExportJs = `
      // Enhanced Customer Export Handlers (Excel / CSV & PDF)
      window.exportCustomersExcel = function(scope) {
        const isSelectedOnly = scope === 'selected' && window.crmState.selectedCustomerIds.size > 0;
        const customersToExport = isSelectedOnly 
          ? window.crmState.customers.filter(c => window.crmState.selectedCustomerIds.has(c.customerCode || c.id))
          : window.crmState.customers;

        const headers = [
          "Customer Code", "Name", "Email", "Phone", "Segment", "Status",
          "Total Orders", "Total Spent (INR)", "Cart Status", "Cart Value (INR)",
          "Is Live Now", "Fraud Score", "Address Status", "City", "State", "Region", "Loyalty Tier"
        ];

        const rows = customersToExport.map(c => [
          \`"\${c.customerCode || c.id}"\`,
          \`"\${(c.name || '').replace(/"/g, '""')}"\`,
          \`"\${c.email || ''}"\`,
          \`"\${c.phone || ''}"\`,
          \`"\${c.segment || 'REGULAR'}"\`,
          \`"\${c.status || 'ACTIVE'}"\`,
          c.totalOrders || 0,
          c.totalSpent || 0,
          \`"\${c.cartStatus || 'EMPTY'}"\`,
          c.cartValue || 0,
          c.isLiveNow ? "YES" : "NO",
          c.fraudRiskScore || 0,
          c.incompleteAddressFlag ? "INCOMPLETE" : "VERIFIED",
          \`"\${c.primaryAddress?.city || 'Mumbai'}"\`,
          \`"\${c.primaryAddress?.state || 'Maharashtra'}"\`,
          \`"\${c.primaryAddress?.region || 'NORTH'}"\`,
          \`"\${c.loyaltyTier || 'BRONZE'}"\`
        ].join(","));

        const csvContent = "\\uFEFF" + [headers.join(","), ...rows].join("\\r\\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", \`SellerHub_Customers_\${isSelectedOnly ? 'Selected_' + window.crmState.selectedCustomerIds.size : 'All'}_\${Date.now()}.csv\`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.showToast(\`Exported \${customersToExport.length} customer profiles to Excel/CSV format!\`, 'success');
      };

      window.exportCustomersPdf = function(scope) {
        const isSelectedOnly = scope === 'selected' && window.crmState.selectedCustomerIds.size > 0;
        if (isSelectedOnly) {
          window.print();
        } else {
          window.open('/api/seller/' + window.crmState.storeId + '/customers/export?format=pdf', '_blank');
          window.showToast('Opened printable Customer Intelligence Register!', 'success');
        }
      };
`;

if (!code.includes('window.exportCustomersExcel = function')) {
  code = code.replace(
    'window.exportCustomerCohort = function() {',
    customerExportJs + '\n\n      window.exportCustomerCohort = function() {'
  );
}

// 3. Fix sort select to eliminate any browser blue focus ring and collision with neighboring columns
code = code.replace(
  'id="customer-sort-select" onchange="window.handleSortChange(this.value)" class="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121722] border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs"',
  'id="customer-sort-select" onchange="window.handleSortChange(this.value)" class="w-full py-2 px-3.5 rounded-xl bg-white dark:bg-[#121722] hover:bg-slate-50 dark:hover:bg-[#182030] border border-slate-300 dark:border-white/15 hover:border-slate-400 text-slate-800 dark:text-slate-100 text-xs font-sans font-bold !outline-none focus:!outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-xs transition-all"'
);

fs.writeFileSync(targetFile, code, 'utf8');
console.log('Successfully patched build_seller_customers.cjs');

